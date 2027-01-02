'use strict';
/* 麻將桌上的小人物：名字、個性、台詞、畫像。全部原創，不要換成真實人物或別的遊戲的角色。
   st 是打牌的個性，給 mjBot 用：call 愛不愛吃碰（0 少、1 一般、2 愛）、def 小心的程度、pair 愛留對子、wild 隨性的程度。
   台詞（taunt-data.js）和表情只看大家都看得到的事（誰吃碰槓、誰胡、等多久），不看手牌，所以不會洩漏有沒有聽牌。 */
const MJPPL = [
  { n: '阿春嬸', d: '菜市場人緣最好，看到就想碰', st: { call: 2, def: .6 } },
  { n: '土豆伯', d: '下了一輩子棋，打牌最小心', st: { call: 1, def: 2.2 } },
  { n: '珍珍', d: '手搖飲店員，動作快，愛吃牌', st: { call: 2, def: .9, chi: 1 } },
  { n: '阿迅', d: '單車少年，只管往前衝', st: { call: 2, def: 0 } },
  { n: '小墨', d: '隨身帶算盤，每張都算過', st: { call: 1, def: 1.3 } },
  { n: '虎弟', d: '戴虎帽的小壯丁，愛湊三張一樣的', st: { call: 1, def: .5, pair: 1 } },
  { n: '喵老闆', d: '夜市攤主，想到什麼打什麼', st: { call: 1, def: .4, wild: 7 } },
  { n: '月兔', d: '太空兔子，喜歡安靜自己湊', st: { call: 0, def: 1.1 } }
];
/* 每個人分三層：背後、臉、前面的帽子頭髮 */
const MJART = [
  { b: '<path d="M14 80c2-16 12-20 26-20s24 4 26 20z" fill="#d9534f"/><path d="M33 61l7 8 7-8" fill="#fff"/><g fill="#ffe27a"><circle cx="22" cy="73" r="2.500"/><circle cx="58" cy="73" r="2.500"/><circle cx="40" cy="76" r="2.500"/></g><circle cx="17" cy="38" r="10" fill="#3a241c"/><circle cx="63" cy="38" r="10" fill="#3a241c"/>', s: '#f6cfa9', f: '<path d="M15 36C14 12 28 7 40 7s26 5 25 29C56 24 24 24 15 36z" fill="#c2375a"/><g fill="#ffd1dc"><circle cx="27" cy="20" r="3.500"/><circle cx="41" cy="14" r="3.500"/><circle cx="54" cy="21" r="3.500"/></g><path d="M62 31l13-4-4 9 5 6-13-3z" fill="#c2375a"/>' },
  { b: '<path d="M14 80c2-16 12-20 26-20s24 4 26 20z" fill="#5d7f4c"/><path d="M40 61v19" stroke="#3f5a33" stroke-width="2"/>', s: '#e9b98c', f: '<path d="M4 31 40 4l36 27c-14-5-58-5-72 0z" fill="#dcb25c" stroke="#a67c2d" stroke-width="2"/><path d="M40 5 24 27M40 5l16 22M40 5v21" stroke="#a67c2d" stroke-width="1.500"/><path d="M25 36q5-4 10 0M45 36q5-4 10 0" stroke="#fff" stroke-width="3.500" fill="none" stroke-linecap="round"/>', e: '<path d="M25 51c6-3 12-2 15 0 3-2 9-3 15 0-2 15-10 19-15 19s-13-4-15-19z" fill="#fff" stroke="#d8d8d0"/>', my: 57 },
  { b: '<path d="M14 80c2-16 12-20 26-20s24 4 26 20z" fill="#7fc8a9"/><path d="M28 62h24v18H28z" fill="#fff"/><circle cx="20" cy="14" r="11" fill="#7a4a2b"/><circle cx="60" cy="14" r="11" fill="#7a4a2b"/>', s: '#fbd9bc', f: '<path d="M15 40C13 16 26 11 40 11s27 5 25 29c-4-9-9-13-13-14-6 5-22 7-28 3-4 2-7 6-9 11z" fill="#8a5632"/><g transform="rotate(14 60 24)"><path d="M54 18h13l-2 15h-9z" fill="#f2c48f" stroke="#a8703c" stroke-width="1.500"/><path d="M60 18l3-9" stroke="#e2557b" stroke-width="2.500"/><g fill="#3a241c"><circle cx="58" cy="30" r="1.600"/><circle cx="62" cy="30" r="1.600"/><circle cx="60" cy="26.500" r="1.600"/></g></g>' },
  { b: '<path d="M14 80c2-16 12-20 26-20s24 4 26 20z" fill="#f0a23a"/><path d="M14 76 34 61M66 76 46 61" stroke="#fff" stroke-width="4"/>', s: '#eab88f', f: '<path d="M15 35C13 10 28 6 40 6s27 4 25 29z" fill="#2f7fd0"/><path d="M24 12q-5 9-5 20M40 7v25M56 12q5 9 5 20" stroke="#174b85" stroke-width="3.500" fill="none"/><path d="M14 33h52" stroke="#174b85" stroke-width="4" stroke-linecap="round"/><path d="M16 36l8 24M64 36l-8 24" stroke="#333" stroke-width="1.800"/>' },
  { b: '<path d="M14 80c2-16 12-20 26-20s24 4 26 20z" fill="#4f63a8"/><path d="M28 61l12 14 12-14" fill="none" stroke="#e8ecff" stroke-width="5"/>', s: '#f8d6b5', f: '<path d="M15 40C14 18 26 13 40 13s26 5 25 27c-3-8-6-11-10-13H25c-4 2-7 5-10 13z" fill="#20242f"/><path d="M23 4h34v15H23z" fill="#2b3354"/><path d="M18 17h44v5H18z" fill="#3b4673"/><circle cx="40" cy="11" r="3.500" fill="#e5b84b"/>', e: '<g fill="#ffffff30" stroke="#333" stroke-width="2"><circle cx="30" cy="42" r="8"/><circle cx="50" cy="42" r="8"/><path d="M38 42h4"/></g>' },
  { b: '<path d="M14 80c2-16 12-20 26-20s24 4 26 20z" fill="#c8382f"/><path d="M34 62h12v18H34z" fill="#ffd65a"/>', s: '#f8cfa6', f: '<circle cx="18" cy="14" r="9" fill="#f2a135" stroke="#8a4b12" stroke-width="2"/><circle cx="62" cy="14" r="9" fill="#f2a135" stroke="#8a4b12" stroke-width="2"/><path d="M12 42C9 15 24 7 40 7s31 8 28 35c-5-12-12-15-28-15s-23 3-28 15z" fill="#f2a135" stroke="#8a4b12" stroke-width="2"/><path d="M33 13h14M35 18h10M40 11v11" stroke="#8a4b12" stroke-width="2.500"/><path d="m16 27 8 3M64 27l-8 3M20 20l6 4M60 20l-6 4" stroke="#8a4b12" stroke-width="3" stroke-linecap="round"/>' },
  { b: '<path d="M14 80c2-16 12-20 26-20s24 4 26 20z" fill="#fff"/><path d="M26 62h28v18H26z" fill="#2f5d8c"/><path d="M16 34 17 14l15 9M64 34l-1-20-15 9" fill="#9a9fa8"/>', s: '#b4b9c2', f: '<path d="M22 25c-6-16 8-20 18-20s24 4 18 20z" fill="#fff" stroke="#c9ccd2" stroke-width="1.500"/><path d="M22 22h36v6H22z" fill="#d9534f"/><path d="M8 46l12 2M8 54l12-1M72 46l-12 2M72 54l-12-1" stroke="#6b707a" stroke-width="1.800" stroke-linecap="round"/><path d="M37 47h6l-3 4z" fill="#e58a96"/>' },
  { b: '<path d="M12 80c2-16 12-20 28-20s26 4 28 20z" fill="#eef1f6"/><path d="M30 66h20v9H30z" fill="#6aa6d8"/><circle cx="54" cy="71" r="2.500" fill="#e2557b"/><path d="M30 24C20 6 24-2 29 0s9 10 9 20M50 24C60 6 56-2 51 0s-9 10-9 20" fill="#fff" stroke="#d6a9b8" stroke-width="2"/>', s: '#fff6f4', f: '<circle cx="40" cy="42" r="29" fill="#bfe3ff26" stroke="#dfe6ef" stroke-width="5"/><path d="M19 31q5-11 14-14" stroke="#fff" stroke-width="3.500" fill="none" stroke-linecap="round"/><path d="M38 47h4l-2 3z" fill="#e58a96"/>' }
];
/* 表情：n 平常、h 開心、s 失手、t 思考、z 等很久、o 驚訝；贏牌動畫用 l 大笑、w 眨眼吐舌頭、c 大哭 */
function mjFace(a, mood = 'n', c = '') {
  const p = MJART[a] || MJART[0], K = '#2a1a10', y = p.my || 54, L = (d, w = 3) => `<path d="${d}" fill="none" stroke="${K}" stroke-width="${w}" stroke-linecap="round"/>`, dot = `<g fill="${K}"><circle cx="30" cy="42" r="3.400"/><circle cx="50" cy="42" r="3.400"/></g><g fill="#fff"><circle cx="31.200" cy="40.800" r="1.100"/><circle cx="51.200" cy="40.800" r="1.100"/></g>`;
  const M = { n: dot + L(`M35 ${y}q5 4 10 0`, 2.5), h: L('M25 43q5-7 10 0M45 43q5-7 10 0') + `<path d="M32 ${y - 1}h16q-1 9-8 9t-8-9z" fill="#a8322c"/>`, s: L('M26 39l8 3-8 3M54 39l-8 3 8 3') + L(`M34 ${y + 3}q6-6 12 0`, 2.500) + '<path d="M62 33q-5 7 0 9 5-2 0-9z" fill="#7cc4f2"/>', t: `<g fill="${K}"><circle cx="32" cy="40" r="3.200"/><circle cx="52" cy="40" r="3.200"/></g>` + L(`M37 ${y + 1}h7`, 2.500), z: L('M25 42h10M45 42h10') + `<ellipse cx="40" cy="${y + 1}" rx="3.500" ry="4" fill="#a8322c"/>`, o: `<g fill="#fff" stroke="${K}" stroke-width="1.500"><circle cx="30" cy="41" r="5.500"/><circle cx="50" cy="41" r="5.500"/></g><g fill="${K}"><circle cx="30" cy="41" r="2.300"/><circle cx="50" cy="41" r="2.300"/></g><ellipse cx="40" cy="${y + 2}" rx="4" ry="5" fill="#a8322c"/>`,
    l: L('M23 37l11 4.500-11 4.500M57 37l-11 4.500 11 4.500', 3.400) + `<path d="M27 ${y - 3}h26q0 15-13 15t-13-15z" fill="#8f1f1a" stroke="${K}" stroke-width="2"/><path d="M29 ${y - 3}h22v3.500H29z" fill="#fff"/><path d="M32 ${y + 8}q8-7 16 0-7 6-16 0z" fill="#ff8d96"/>`, w: L('M24 42q5-6 11 0', 3.400) + `<circle cx="50" cy="41" r="4.200" fill="${K}"/><circle cx="51.500" cy="39.500" r="1.400" fill="#fff"/><path d="M44 33q6-5 12-1" fill="none" stroke="${K}" stroke-width="2.800" stroke-linecap="round"/>` + `<path d="M31 ${y - 1}q9 6 18 0" fill="none" stroke="${K}" stroke-width="2.800" stroke-linecap="round"/><path d="M37 ${y + 2}v6q0 5 5 5t5-5v-7q-5 2-10 1z" fill="#ff7d8a" stroke="${K}" stroke-width="1.800"/><path d="M42 ${y + 4}v5" stroke="#c94a58" stroke-width="1.500"/>`,
    c: `<path d="M25 44q-4 14-3 22h7q1-12 2-22zM49 44q1 10 2 22h7q1-8-3-22z" fill="#7cc4f2"/>` + L('M25 43q5 4 10 0M45 43q5 4 10 0M25 36l9-3M55 36l-9-3') + `<path d="M31 ${y + 7}q9-13 18 0-3 2-4.500 0-2 2-4.500 0-2.500 2-4.500 0-2 2-4.500 0z" fill="#8f1f1a" stroke="${K}" stroke-width="2"/>` };
  return `<svg class="mav ${c}" viewBox="-3 -5 86 86" role="img" aria-label="${MJPPL[a] ? MJPPL[a].n : ''}"><g>${p.b}<circle cx="40" cy="39" r="25" fill="${p.s}"/><g fill="#f39a8c70"><circle cx="23" cy="50" r="4"/><circle cx="57" cy="50" r="4"/></g>${p.e && p.my ? p.e : ''}${M[mood] || M.n}${p.e && !p.my ? p.e : ''}${p.f}</g></svg>`;
}
/* 讓四家的人物都有效而且不重複；keep 是優先保留的座位 */
function mjCast(G, keep = -1) {
  const used = new Set(), ok = p => Number.isInteger(p.a) && p.a >= 0 && p.a < MJPPL.length && !used.has(p.a), L = G.p.map((p, j) => j).sort((x, y) => (y === keep) - (x === keep) || G.p[x].ai - G.p[y].ai);
  for (const j of L) { const p = G.p[j]; if (!ok(p)) p.a = -1; else used.add(p.a); }
  for (const j of L) { const p = G.p[j]; if (p.a < 0) { const free = MJPPL.map((x, k) => k).filter(k => !used.has(k)); p.a = free[(j * 3 + G.id.length) % free.length]; used.add(p.a); } if (p.ai) p.n = MJPPL[p.a].n; } return G;
}
/* 這一步誰會嗆什麼（台詞在 taunt-data.js）。只用公開的資訊；用局號和張數決定，所以每支手機看到的一樣。id 相同就是同一句，不重複說 */
function mjLine(P) {
  const n = P.p.reduce((s, p) => s + p.d.length, 0), pick = (j, k, id, h) => ({ j, k, n: h, id: [P.id, P.hn, id].join(), a: P.p[j].a });
  if (P.s === 'end' || P.s === 'over') return null;
  if (P.ev && P.ev[1] >= 0 && P.s === 'turn' && P.ev[0] !== '花') return { ...pick(P.ev[1], 'call', 'c' + P.q, tnHash(P.id + P.hn + P.q)), up: 1 };
  if (!n && !P.p.some(p => p.m.length)) return P.s === 'turn' ? pick(tnHash(P.id + P.hn) % 4, 'go', 'go', P.hn) : null;
  /* 剛打出牌的人：等人吃碰時看 last，沒有人要就是現在這一家的上家 */
  const j = P.s === 'claim' ? (P.last && !P.last[2] ? P.last[1] : -1) : (P.t + 3) % 4; if (j < 0 || !P.p[j].d.length) return null; const id = [n, j].join(), h = tnHash([P.id, P.hn, id].join()); return h % 9 < 5 ? pick(j, 'out', id, h >> 4) : null;
}
/* 胡牌動畫要用的資料；流局沒有 */
function mjShow(P, at, nm) {
  const r = P.res; if (P.s !== 'end' || !r || !r.w.length) return null; const w = r.w[0], k = [P.id, P.hn].join(), L = r.by >= 0 ? [r.by] : [0, 1, 2, 3].filter(j => j !== w.i);
  return { key: 'mj' + k, at, w: [P.p[w.i].a, nm(w.i)], l: L.map(j => [P.p[j].a, nm(j)]), h: r.w.length > 1 ? (r.w.length > 2 ? '三家都胡！' : '兩家都胡！') : r.by < 0 ? '自摸！' : '胡啦！', k: 'win', n: tnHash(k) };
}
function mjMood(P, j, long) {
  if (P.s === 'end' && P.res) return P.res.w.some(w => w.i === j) ? 'h' : P.res.by === j ? 's' : P.res.w.length ? 'o' : 'n';
  if (P.ev && P.s === 'turn' && P.ev[0] !== '花') { if (P.ev[1] === j) return 'h'; if (P.ev[0] === '槓') return 'o'; }
  return long ? (P.t === j ? 't' : 'z') : P.s === 'turn' && P.t === j ? 't' : 'n';
}
