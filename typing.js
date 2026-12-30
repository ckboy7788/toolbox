'use strict';
/* 英打訓練。內容在 typing-data.js，主程式在 app.js。成績只存在這台裝置。 */
const typingFresh = () => ({ tab: 'lesson', les: {}, best: {}, keys: {}, hist: [], set: 'basic', spell: false, secs: 60, own: '', kb: true, board: {} });
const yS = () => S.typing;
let ty = null; /* 正在練的這一回 */
const TYF = [['左手小指', '`1qaz'], ['左手無名指', '2wsx'], ['左手中指', '3edc'], ['左手食指', '45rtfgvb'], ['右手食指', '67yuhjnm'], ['右手中指', '8ik,'], ['右手無名指', '9ol.'], ['右手小指', "0-=p[];'/"], ['大拇指', ' ']];
const TYROW = ['`1234567890-=', 'qwertyuiop[]', "asdfghjkl;'", 'zxcvbnm,./'];
const TYSH = { '~': '`', '!': '1', '@': '2', '#': '3', $: '4', '%': '5', '^': '6', '&': '7', '*': '8', '(': '9', ')': '0', _: '-', '+': '=', '{': '[', '}': ']', ':': ';', '"': "'", '<': ',', '>': '.', '?': '/' };
const tyBase = c => TYSH[c] || c.toLowerCase(), tyShift = c => !!TYSH[c] || /[A-Z]/.test(c), tyFin = k => TYF.findIndex(f => f[1].includes(k));
const tyTouch = () => matchMedia('(pointer:coarse)').matches;
/* 全形、彎引號、長破折號都換成鍵盤上打得到的字 */
const tyNorm = s => String(s).replace(/[\uff01-\uff5e]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[‘’‛′]/g, "'").replace(/[“”″「」]/g, '"').replace(/[–—−]/g, '-').replace(/…/g, '...').replace(/[\s\u3000]+/g, ' ').replace(/、/g, ',').replace(/。/g, '.');
const tySome = (a, n) => { let o = []; while (a.length && o.length < n) o = o.concat(shuffle(a)); return o.slice(0, n); };
const tyVocab = k => TY_SETS[k][1].split('\n').map(l => { const i = l.indexOf(' '); return [l.slice(0, i), l.slice(i + 1)]; });

/* ---------- 出題 ---------- */
function tyLesson(i) {
  const [, k] = TY_LESSONS[i];
  if (i === 15) return tySome([...new Set(TY_COMMON)].filter(w => w.length > 2 && w.length < 7), 16).map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
  if (i === 16) return ['11 22 33 44 55', '66 77 88 99 00', ...Array.from({ length: 12 }, () => String(100 + ri(9900)))].join(' ');
  const [a, b] = k, know = TY_LESSONS.slice(0, i + 1).map(x => x[1]).join(''), pat = [a + a + a, b + b + b, a + b + a, b + a + b, a + a + b, b + b + a];
  const old = [...know].filter(c => /[a-z]/.test(c) && !k.includes(c)), words = [...new Set(TY_COMMON)].filter(w => w.length > 1 && [...w].every(c => know.includes(c)));
  const hot = words.filter(w => [...k].some(c => w.includes(c))), rnd = () => { const p = old.length ? old : [a, b]; return shuffle([a, b, p[ri(p.length)], p[ri(p.length)]]).join(''); };
  const punct = /[a-z]/.test(b) ? '' : b, tail = hot.length > 3 ? tySome(hot, 12) : Array.from({ length: 10 }, rnd);
  if (punct && i > 3) tail.forEach((w, j) => { if (j % 3 === 1) tail[j] = w + punct; });
  return [...pat, ...Array.from({ length: 6 }, rnd), ...tail].join(' ');
}
/* 常錯的鍵：至少打過 8 次、錯超過 6% */
const tyWeak = () => Object.entries(yS().keys).filter(([k, [h, m]]) => /^[a-z]$/.test(k) && h + m >= 8 && m / (h + m) > .06).sort((a, b) => b[1][1] / (b[1][0] + b[1][1]) - a[1][1] / (a[1][0] + a[1][1])).slice(0, 5).map(x => x[0]);
function tyMake(kind, id) {
  const o = { kind, id, i: 0, m: [], n: 0, bad: 0, t0: 0, t1: 0, lim: 0, strict: false, miss: {}, tries: 0, zh: null, title: '', tip: '' };
  if (kind === 'lesson') { const L = TY_LESSONS[+id]; Object.assign(o, { title: `第 ${+id + 1} 課　${L[0]}`, tip: L[2], text: tyLesson(+id), strict: true }); }
  if (kind === 'weak') { const w = tyWeak(), all = [...new Set(TY_COMMON)].filter(x => x.length > 2); Object.assign(o, { title: `加強 ${w.join('、').toUpperCase()}`, tip: '這些是你最近比較常打錯的鍵。', text: tySome(all.filter(x => w.some(c => x.includes(c))), 24).join(' '), strict: true }); }
  if (kind === 'word') { const v = tySome(tyVocab(id), 20); Object.assign(o, { title: TY_SETS[id][0], text: v.map(x => x[0]).join(' '), zh: v.map(x => x[1]), strict: yS().spell, spell: yS().spell }); }
  if (kind === 'text') { const x = TY_TEXTS[+id]; Object.assign(o, { title: x[1], tip: x[2], text: x[3] }); }
  if (kind === 'test') { const s = yS().secs; Object.assign(o, { id: s, title: `${s / 60} 分鐘測速`, lim: s, text: tySome([...new Set(TY_COMMON)].filter(x => x.length > 1), s * 3).join(' ') }); }
  if (kind === 'own') Object.assign(o, { title: '我貼的文章', text: tyOwn(yS().own).text });
  return o;
}
function tyOwn(s) { const a = tyNorm(s), t = a.replace(/[^\x20-\x7e]/g, '').replace(/ +/g, ' ').trim().slice(0, 5000); return { text: t, cut: /[^\x20-\x7e]/.test(a) }; }

/* ---------- 計分：5 個字元算 1 個字 ---------- */
const tyTime = () => !ty.t0 ? 0 : Math.max(.5, ((ty.t1 || Date.now()) - ty.t0) / 1000);
const tyGood = () => ty.m.slice(0, ty.i).filter(x => x !== 2).length;
const tyWpm = () => ty.t0 ? Math.round(tyGood() / 5 / (tyTime() / 60)) : 0;
const tyAcc = () => ty.n ? Math.floor((ty.n - ty.bad) / ty.n * 100) : 100;
const tyStar = a => a >= 97 ? 3 : a >= 93 ? 2 : a >= 85 ? 1 : 0;
const stars = n => '★'.repeat(n) + '☆'.repeat(3 - n);

/* ---------- 打字 ---------- */
function tyKey(c) {
  if (!ty || ty.done) return;
  const e = ty.text[ty.i]; if (!ty.t0) ty.t0 = Date.now();
  if (ty.lim && Date.now() - ty.t0 >= ty.lim * 1000) return tyEnd();
  const k = e.toLowerCase(), s = yS().keys[k] || (yS().keys[k] = [0, 0]), ok = c === e;
  ty.n++;
  if (ok) { if (!ty.tries) s[0]++; ty.m[ty.i] = ty.tries ? 3 : 1; ty.tries = 0; ty.i++; }
  else {
    ty.bad++; if (!ty.tries) { s[1]++; ty.miss[k] = (ty.miss[k] || 0) + 1; } beep(200, 0, .06, .12, 'square');
    if (ty.strict) ty.tries++; else ty.m[ty.i++] = 2;
  }
  if (ty.i >= ty.text.length) return tyEnd();
  tyPaint(!ok);
}
function tyBack() { if (ty && !ty.done && !ty.strict && ty.i > 0) { ty.i--; ty.m.length = ty.i; tyPaint(); } }
function tyEnd() {
  const y = yS(); ty.t1 = ty.lim ? Math.min(Date.now(), ty.t0 + ty.lim * 1000) : Date.now(); ty.done = true;
  const w = tyWpm(), a = tyAcc(), key = ty.kind + (ty.kind === 'word' && ty.spell ? '-s-' : '-') + ty.id, old = y.best[key];
  ty.old = old || 0;
  if (ty.kind === 'lesson') { const s = tyStar(a), p = y.les[ty.id] || 0; if (s > p) y.les[ty.id] = s; }
  if (ty.kind !== 'own' && ty.kind !== 'weak' && a >= 80 && w > (old || 0)) { y.best[key] = w; ty.rec = !!old; }
  if (ty.kind === 'test') { y.hist.push({ d: today(), w, a, s: ty.lim }); y.hist = y.hist.slice(-30); }
  ding(); save(); draw();
}
function tyBegin(kind, id) { ty = tyMake(kind, id); if (!ty.text) { ty = null; return toast('先貼上一段英文'); } }

/* ---------- 畫面 ---------- */
function typingView() { return !ty ? tyMenu() : ty.done ? tyResult() : tyRun(); }
function tyMenu() {
  const y = yS(), tab = (k, n) => `<button data-a="ytab" data-v="${k}" class="${y.tab === k ? 'on' : ''}">${n}</button>`, weak = tyWeak(), bst = k => y.best[k] ? `最快 ${y.best[k]}` : '還沒練過';
  const body = {
    lesson: () => `${tyTouch() ? '<p class="ynote">指法要用真的鍵盤練才有用。手機可以練單字和短文。</p>' : ''}
      ${weak.length ? `<div class="row"><button class="go" data-a="ygo" data-v="weak">加強常錯的鍵：${weak.join(' ').toUpperCase()}</button></div>` : ''}
      <ol class="yles">${TY_LESSONS.map((l, i) => `<li><button data-a="ygo" data-v="lesson" data-s="${i}"><small>第 ${i + 1} 課</small><b>${esc(l[0])}</b><span aria-label="${y.les[i] || 0} 顆星">${stars(y.les[i] || 0)}</span></button></li>`).join('')}</ol><small>照順序練，也可以直接跳到想練的課。星星看正確率，不看速度：85% 一顆、93% 兩顆、97% 三顆。</small>`,
    word: () => `<div class="row"><button data-a="yspell" data-v="0" class="${y.spell ? '' : 'on'}">看英文打</button><button data-a="yspell" data-v="1" class="${y.spell ? 'on' : ''}">看中文拼英文</button></div>
      <div class="ycard">${Object.entries(TY_SETS).map(([k, s]) => `<button data-a="ygo" data-v="word" data-s="${k}"><b>${s[0]}</b><span>${s[1].split('\n').length} 個字，一回抽 20 個</span><small>${bst('word-' + (y.spell ? 's-' : '') + k)}</small></button>`).join('')}</div>
      <small>${y.spell ? '只看中文，把英文拼出來。同一個字母錯兩次，會告訴你答案。' : '看著英文打，下面有中文意思，順便背單字。'}</small>`,
    text: () => `<div class="ycard">${TY_TEXTS.map((t, i) => `<button data-a="ygo" data-v="text" data-s="${i}"><b lang="en">${esc(t[1])}</b><span>${esc(t[2])}</span><small>${t[0]}・${t[3].split(' ').length} 字・${bst('text-' + i)}</small></button>`).join('')}</div>`,
    test: () => `<div class="row"><button class="go" data-a="ygo" data-v="test">開始測速</button>${[60, 180, 300].map(s => `<button data-a="ysecs" data-v="${s}" class="${y.secs === s ? 'on' : ''}">${s / 60} 分鐘</button>`).join('')}</div>
      <small>打下第一個字才開始計時。題目是隨機的常用字，每次都不一樣。</small>
      <div class="cols"><section><h2>我的紀錄</h2>${y.hist.length ? `<div class="yhist">${y.hist.slice(-10).map(h => { const mx = Math.max(...y.hist.slice(-10).map(x => x.w), 1); return `<div><b>${h.w}</b><i style="height:${Math.max(4, h.w / mx * 110)}px"></i><small>${h.d.slice(5).replace('-', '/')}<br>${h.a}%</small></div>`; }).join('')}</div><small>最近 ${Math.min(10, y.hist.length)} 次，上面是每分鐘字數，下面是正確率。</small>` : '<p class="dim">測過就會出現在這裡。</p>'}</section>
      <section><h2>${esc(C().name)}擂台</h2>${tyBoard()}</section></div>`,
    own: () => `<label>把英文貼在這裡，例如課文、單字或演講稿<textarea id="yo" data-c="yown" rows="8" lang="en" spellcheck="false">${esc(y.own)}</textarea></label><div class="row"><button class="go" data-a="ygo" data-v="own">開始打</button>${y.own ? '<button data-a="yclr">清空</button>' : ''}</div><small>只存在這台裝置，不會上傳。中文字會自動跳過，最多 5000 個字元。</small>`
  };
  return `<div class="t ty"><div class="ehd"><div><h1>英打訓練</h1><p class="dim">先求準，再求快。正確率穩定在 95% 以上，速度自然會上來。</p></div></div>
    <div class="chips">${tab('lesson', '指法入門')}${tab('word', '單字')}${tab('text', '短文')}${tab('test', '測速和擂台')}${tab('own', '貼自己的文章')}</div>${(body[y.tab] || body.lesson)()}</div>`;
}
function tyRank() { const b = yS().board[C().id] || {}; return Object.entries(b).map(([n, r]) => ({ n: +n, ...r })).filter(r => has(r.n)).sort((x, z) => z.w - x.w || z.a - x.a); }
function tyBoard() {
  const L = tyRank();
  return L.length ? `<table><tbody>${L.slice(0, 10).map((r, i) => `<tr class="${i ? '' : 'now'}"><td>第 ${i + 1} 名</td><td class="n">${esc(lab(r.n))}</td><td>${r.w} 字／分</td><td>${r.a}%</td></tr>`).join('')}</tbody></table><button class="lite" data-a="ybclr">清空擂台</button>` : '<p class="dim">同學輪流上來測 1 分鐘，測完填座號就會上榜。只記每個人最好的一次。</p>';
}
const tyCh = (i, spell) => {
  const c = ty.text[i], m = ty.m[i], now = i === ty.i, hide = spell && i >= ty.i && c !== ' ' && !(now && ty.tries > 1);
  return `<span class="${now ? 'now' + (ty.tries ? ' er' : '') : i < ty.i ? (m === 2 ? 'no' : m === 3 ? 'fix' : 'ok') : ''}">${hide ? '_' : c === ' ' ? (now && ty.zh ? '␣' : m === 2 && i < ty.i ? '␣' : ' ') : esc(c)}</span>`;
};
/* 單字模式一次只看一個字 */
function tyWordAt() { let k = 0, a = 0; for (let j = 0; j < ty.i; j++) if (ty.text[j] === ' ') { k++; a = j + 1; } let b = ty.text.indexOf(' ', a); if (b < 0) b = ty.text.length; return [k, a, b]; }
function tyTextHtml() {
  if (!ty.zh) return [...ty.text].map((_, i) => tyCh(i)).join('');
  const [k, a, b] = tyWordAt(), nx = ty.zh[k + 1];
  return `<small>第 ${k + 1} 個，共 ${ty.zh.length} 個</small><div class="yw" lang="en">${Array.from({ length: Math.min(b + 1, ty.text.length) - a }, (_, j) => a + j).filter(i => i < b || ty.i === b).map(i => tyCh(i, ty.spell)).join('')}</div><p class="yzh">${esc(ty.zh[k])}</p><small>${ty.i === b ? '按空白鍵，下一個' : nx ? `下一個：${esc(nx)}` : '最後一個'}</small>`;
}
function tyKb() {
  const e = ty.text[ty.i] || ' ', k = tyBase(e), f = tyFin(k), sh = tyShift(e), left = f < 4, hid = ty.spell && ty.tries < 2;
  const key = (c, cls = '') => `<kbd class="f${tyFin(c)} ${!hid && c === k ? 'hit' : ''} ${cls}">${esc(c.toUpperCase())}</kbd>`, shk = l => `<kbd class="w f${l ? 0 : 7} ${!hid && sh && l !== left ? 'hit' : ''}">Shift</kbd>`;
  return `<p class="yfin">${hid ? '自己拼拼看' : `${sh ? `${left ? '右手' : '左手'}小指按住 Shift，` : ''}${TYF[f] ? TYF[f][0] : ''}按 <b>${e === ' ' ? '空白鍵' : esc(e)}</b>`}</p>
    <div class="ykb" aria-hidden="true">${TYROW.map((r, i) => `<div>${i === 3 ? shk(true) : i ? `<kbd class="gap" style="flex:${.3 + i * .35}"></kbd>` : ''}${[...r].map(c => key(c, 'fj'.includes(c) ? 'bump' : '')).join('')}${i === 3 ? shk(false) : ''}</div>`).join('')}<div><kbd class="gap" style="flex:3"></kbd><kbd class="sp f8 ${!hid && e === ' ' ? 'hit' : ''}">空白鍵</kbd><kbd class="gap" style="flex:3"></kbd></div></div>`;
}
function tyRun() {
  const tc = tyTouch();
  return `<div class="t ty run"><div class="yhd"><div><h2>${esc(ty.title)}</h2>${ty.tip ? `<small>${esc(ty.tip)}</small>` : ''}</div><div class="yst"><span><b id="yt"></b><small>${ty.lim ? '剩餘時間' : '時間'}</small></span><span><b id="yw"></b><small>每分鐘字數</small></span><span><b id="ya"></b><small>正確率</small></span></div><div class="row">${tc ? '' : `<button data-a="ykb">${yS().kb ? '收起鍵盤圖' : '看鍵盤圖'}</button>`}<button data-a="yagain">重來</button><button data-a="yquit">離開</button></div></div>
    <div class="ybar"><i id="yp"></i></div>
    <div class="ybox ${ty.zh ? 'one' : ''}" id="yx" data-a="yfocus" lang="en">${tyTextHtml()}</div>
    ${tc ? '<input id="yin" lang="en" inputmode="text" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="done" aria-label="在這裡打字"><p class="dim ytap">點上面的框就會出現鍵盤。請切到英文鍵盤。</p>' : `<p class="ywarn" id="yim" hidden></p>${yS().kb ? `<div id="yk">${tyKb()}</div>` : ''}`}</div>`;
}
function tyResult() {
  const w = tyWpm(), a = tyAcc(), ms = Object.entries(ty.miss).sort((x, y) => y[1] - x[1]).slice(0, 6), t = Math.round(tyTime());
  const words = ty.zh ? ty.text.split(' ').map((x, k, W) => { const s = W.slice(0, k).join(' ').length + (k ? 1 : 0); return [x, ty.zh[k], ty.m.slice(s, s + x.length).some(m => m > 1)]; }).filter(x => x[2]) : [];
  const say = a < 85 ? '先放慢，看準了再按。' : a < 95 ? '不錯，下一回把正確率拉到 95%。' : w < 25 ? '打得很準，可以試著快一點點。' : w < 45 ? '又準又順，繼續保持。' : '很厲害，速度和準度都到位。';
  return `<div class="t ty res2"><h2>${esc(ty.title)}</h2>
    <div class="ybig"><span><b>${w}</b>每分鐘字數</span><span><b>${a}<i>%</i></b>正確率</span><span><b>${ty.lim ? ty.bad : fmt(t)}</b>${ty.lim ? '打錯次數' : '花的時間'}</span></div>
    ${ty.kind === 'lesson' ? `<p class="ystar">${stars(tyStar(a))}</p>` : ''}
    <p class="sum">${ty.rec ? `破紀錄了，之前最快是 ${ty.old}。` : ''}${say}</p>
    ${ms.length ? `<p>這次常錯的鍵：${ms.map(([k, n]) => `<kbd class="big">${k === ' ' ? '空白' : esc(k.toUpperCase())}</kbd> ${n} 次`).join('　')}</p>` : '<p>這次一個都沒打錯。</p>'}
    ${words.length ? `<p>打錯過的字：${words.map(x => `<b lang="en">${esc(x[0])}</b> ${esc(x[1])}`).join('、')}</p>` : ''}
    <div class="row"><button class="go" data-a="yagain">再來一次</button>${ty.kind === 'lesson' && +ty.id < TY_LESSONS.length - 1 ? `<button data-a="ygo" data-v="lesson" data-s="${+ty.id + 1}">下一課</button>` : ''}${ty.kind === 'text' ? `<button data-a="ygo" data-v="text" data-s="${(+ty.id + 1) % TY_TEXTS.length}">下一篇</button>` : ''}<button data-a="yquit">回選單</button></div>
    ${ty.kind === 'test' && ty.lim === 60 ? `<section class="yarena"><h2>${esc(C().name)}擂台</h2>${ty.put ? '' : '<form class="row" data-a="yput">座號 <input type="number" id="yn" min="1" max="999" aria-label="座號"><button>記上擂台</button></form>'}${tyBoard()}</section>` : ''}
    <small>每 5 個字元算 1 個字，空格和標點也算。成績只存在這台裝置。</small></div>`;
}
/* 只更新有變的地方，打快也不會卡 */
function tyPaint(bad) {
  const x = $('#yx'); if (!x) return;
  if (ty.zh) x.innerHTML = tyTextHtml();
  else for (let i = Math.max(0, ty.i - 1); i <= Math.min(ty.i + 1, ty.text.length - 1); i++) x.children[i].outerHTML = tyCh(i);
  if (bad) { x.classList.remove('shake'); void x.offsetWidth; x.classList.add('shake'); }
  if ($('#yk')) $('#yk').innerHTML = tyKb();
  tyScroll(); typingTick();
}
function tyScroll() { const x = $('#yx'), n = x && !ty.zh && x.children[ty.i]; if (n) x.scrollTop = Math.max(0, n.offsetTop - parseFloat(getComputedStyle(x).lineHeight) * 1.4); }
function typingTick() {
  if (!ty || ty.done || !$('#yt')) return;
  if (ty.lim && ty.t0 && Date.now() - ty.t0 >= ty.lim * 1000) return tyEnd();
  const t = tyTime(); $('#yt').textContent = fmt(ty.lim ? Math.ceil(ty.lim - (ty.t0 ? t : 0)) : Math.floor(ty.t0 ? t : 0));
  $('#yw').textContent = t > 2 ? tyWpm() : '－'; $('#ya').textContent = tyAcc() + '%';
  $('#yp').style.width = (ty.lim ? (ty.t0 ? t : 0) / ty.lim : ty.i / ty.text.length) * 100 + '%';
}
let tyVal = '';
function typingMount() {
  if (!ty || ty.done) return;
  const n = $('#yin'), f = document.activeElement;
  if (n) { tyVal = ''; n.value = ''; if (!ty.t0) n.focus({ preventScroll: true }); }
  else if (f && f.tagName === 'BUTTON') f.blur(); /* 不然按空白鍵會按到剛才的按鈕 */
  tyScroll(); typingTick();
}
const typingBusy = () => cur === 'typing' && !!ty;
/* 電腦：直接聽鍵盤，不用輸入框，中文輸入法就不會跳出來 */
document.addEventListener('keydown', e => {
  if (cur !== 'typing' || !ty || ty.done || $('#dlg').open || e.ctrlKey || e.metaKey || (e.altKey && !e.getModifierState('AltGraph')) || e.target.closest('input,textarea,select')) return;
  if (e.key === 'Escape') { e.preventDefault(); ty = null; draw(); return; }
  if (e.target.closest('button,a') && (e.key === 'Enter' || e.key === 'Tab')) return;
  const w = $('#yim'), say = t => { if (w) { w.hidden = !t; w.textContent = t; } };
  if (e.key === 'Process' || e.isComposing || (e.key.length === 1 && e.key > '~')) { e.preventDefault(); return say('現在是中文輸入法，請按 Shift 切成英文再打。'); }
  if (e.key === 'Backspace') { e.preventDefault(); return tyBack(); }
  if (e.key.length !== 1) return;
  e.preventDefault();
  if (e.repeat) return;
  say(e.getModifierState('CapsLock') ? '大寫鎖定（Caps Lock）開著，請先關掉。' : '');
  tyKey(e.key);
});
document.addEventListener('keyup', e => { if (e.code === 'Space' && cur === 'typing' && ty && !ty.done && !e.target.closest('input,textarea')) e.preventDefault(); });
/* 手機：比對輸入框前後的差別，自動選字也不會算錯 */
document.addEventListener('input', e => {
  if (e.target.id !== 'yin' || !ty || ty.done) return;
  const v = tyNorm(e.target.value), run = ty; let p = 0; while (p < v.length && p < tyVal.length && v[p] === tyVal[p]) p++;
  const del = tyVal.length - p, ins = v.slice(p); tyVal = v;
  for (let i = 0; i < del; i++) tyBack();
  for (const c of ins) if (ty === run && !ty.done) tyKey(c);
});

/* ---------- 按鈕 ---------- */
const typingActs = {
  ytab(v) { yS().tab = v; }, yspell(v) { yS().spell = v === '1'; }, ysecs(v) { yS().secs = +v; }, ykb() { yS().kb = !yS().kb; },
  ygo(v, e) { if ($('#yo')) yS().own = $('#yo').value; tyBegin(v, e.dataset.s); if (ty) $('#m').scrollTop = 0; if (v === 'own' && ty && tyOwn(yS().own).cut) toast('鍵盤打不出來的字（例如中文）已經跳過'); },
  yagain() { const o = ty; if (!o) return; if (o.kind === 'own' || o.kind === 'text') tyBegin(o.kind, o.id); else if (!o.done) { Object.assign(o, { i: 0, m: [], n: 0, bad: 0, t0: 0, miss: {}, tries: 0 }); } else tyBegin(o.kind === 'weak' && !tyWeak().length ? 'lesson' : o.kind, o.kind === 'weak' ? '0' : o.id); },
  yquit() { ty = null; }, yfocus() { const n = $('#yin'); if (n) n.focus({ preventScroll: true }); },
  yclr() { const u = snap(); yS().own = ''; toast('清空了', u); },
  yput() {
    const n = int($('#yn').value, 0); if (!has(n)) return toast(`${C().name}沒有這個座號`);
    const b = yS().board[C().id] || (yS().board[C().id] = {}), w = tyWpm(), a = tyAcc(), o = b[n]; ty.put = true;
    if (!o || w > o.w || (w === o.w && a > o.a)) b[n] = { w, a };
    const r = tyRank().findIndex(x => x.n === n) + 1; toast(o && o.w > w ? `${lab(n)} 之前打過 ${o.w}，保留比較好的那次` : `${lab(n)} 目前第 ${r} 名`);
  },
  ybclr() { const u = snap(); delete yS().board[C().id]; toast('擂台清空了', u); }
};
const typingEdits = { yown: e => yS().own = e.value };
