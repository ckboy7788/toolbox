'use strict';
/* 校園切切魚的資料：魚種、關卡、切具、老師、表演。玩法和畫面都是自己寫、自己畫的。
   編號會存進玩家的紀錄，要加新的請接在最後面，不要改順序。 */
/* 魚：k 代號、n 名稱、c 身體、b 肚子、f 鰭、s 長寬、say 切中時的話、d 說明、ok 表示不能切 */
const FK = [
  { k: 'late', n: '遲到魚', c: '#ff8f5a', b: '#ffe3c4', f: '#e0602c', s: [62, 30], say: '下次早點！', d: '咬著吐司一路衝，節奏最穩，拿來練手感。' },
  { k: 'phone', n: '手機魚', c: '#5aa9f0', b: '#dff0ff', f: '#2d72c4', s: [60, 32], say: '手機沒收！', d: '跳到一半會停下來滑手機，滑完才繼續。' },
  { k: 'sleep', n: '瞌睡魚', c: '#a996e8', b: '#ece5ff', f: '#7460c0', s: [64, 34], say: '醒醒！', d: '在切割墊前睡著，不知道什麼時候醒。看到驚嘆號就要出手。' },
  { k: 'chat', n: '聊天魚', c: '#ff8fb4', b: '#ffe6ef', f: '#dd5288', s: [52, 30], say: '安靜！', d: '一定兩條一起來，邊走邊聊，要連切兩刀。' },
  { k: 'note', n: '傳紙條魚', c: '#67c98b', b: '#e2f8e6', f: '#2f9458', s: [60, 29], say: '紙條給我！', d: '快到了又折回去傳紙條，第二次才是真的。' },
  { k: 'hw', n: '沒帶作業魚', c: '#f2c13d', b: '#fff4cc', f: '#c68d10', s: [60, 33], say: '明天補交！', d: '「我有寫，只是沒帶。」會假裝跳過來，其實原地跳。' },
  { k: 'snack', n: '偷吃魚', c: '#ef7a68', b: '#ffe4d6', f: '#bd4536', s: [58, 38], say: '下課再吃！', d: '邊跳邊吃餅乾，步伐忽大忽小，不能只靠節奏。' },
  { k: 'dead', n: '肚子痛魚', c: '#8fc9c4', b: '#ecfaf7', f: '#55948f', s: [62, 32], say: '去保健室！', d: '翻肚裝死，等你鬆懈才突然跳起來，而且沒有預告。' },
  { k: 'run', n: '廁所魚', c: '#4fc6de', b: '#dcf8fd', f: '#1f8ba3', s: [66, 26], say: '走廊別跑！', d: '聽到咻一聲就來了，兩大步直接衝過去。' },
  { k: 'jump', n: '體育魚', c: '#f58a3c', b: '#fff0dc', f: '#2f5da8', s: [60, 31], say: '下來！', d: '最後一步跳超高，在空中停很久，要等落地。' },
  { k: 'copy', n: '抄作業魚', c: '#b6bf4c', b: '#f6f8d6', f: '#7c8422', s: [58, 31], say: '自己寫！', d: '左右各來一條，長得一模一樣，一前一後落地。' },
  { k: 'boss', n: '段考鯨', c: '#4a6596', b: '#dfe8f6', f: '#2d4068', s: [70, 44], say: '考完了！', d: '體型巨大，要切三次，每次來的方式都不同。' },
  { k: 'good', n: '模範魚', c: '#ffd84d', b: '#fffbe3', f: '#f0a51e', s: [58, 31], say: '那是模範魚！', d: '頭上有獎章，乖乖上學。不要切，讓牠過去就加章。', ok: 1 },
  { k: 'boss2', n: '巡堂魚', c: '#8b93a6', b: '#f0f2f7', f: '#5a6277', s: [62, 34], say: '那是巡堂的！', d: '打領帶、走得很慢，還會停下來看你。千萬不要切。', ok: 1 }
];
const FI = Object.fromEntries(FK.map((f, i) => [f.k, i]));
/* 關卡：t 時間、n 名稱、w 天色（0 清晨 1 上午 2 中午 3 下午 4 傍晚 5 夜晚）、B 一拍幾秒、c 幾條、f 魚種和比重（第一個是新面孔） */
const FL = [
  { t: '07:20', n: '校門口', w: 0, B: .46, c: 8, f: { late: 1 } },
  { t: '07:40', n: '早自習', w: 0, B: .46, c: 10, f: { phone: 2, late: 1 } },
  { t: '08:10', n: '第一節', w: 1, B: .44, c: 11, f: { sleep: 2, late: 1, phone: 1 }, show: 0 },
  { t: '09:00', n: '下課十分鐘', w: 1, B: .42, c: 12, f: { chat: 2, late: 1, phone: 1 } },
  { t: '09:10', n: '第二節', w: 1, B: .42, c: 12, f: { note: 2, sleep: 1, late: 1, chat: 1 } },
  { t: '10:10', n: '頒獎典禮', w: 1, B: .42, c: 14, f: { good: 3, late: 2, note: 1, phone: 1 }, show: 1 },
  { t: '11:10', n: '收作業', w: 2, B: .41, c: 14, f: { hw: 3, good: 1, chat: 1, note: 1 } },
  { t: '12:10', n: '午餐時間', w: 2, B: .4, c: 15, f: { snack: 3, hw: 1, chat: 1, good: 1 } },
  { t: '12:40', n: '午休', w: 2, B: .4, c: 15, f: { dead: 3, sleep: 2, snack: 1, good: 1 }, show: 2 },
  { t: '13:20', n: '第五節', w: 3, B: .39, c: 16, f: { run: 3, sleep: 1, hw: 1, dead: 1 } },
  { t: '14:20', n: '體育課', w: 3, B: .38, c: 16, f: { jump: 3, run: 2, good: 1, late: 1 } },
  { t: '15:20', n: '巡堂時間', w: 3, B: .38, c: 17, f: { boss2: 3, phone: 2, chat: 1, sleep: 1, jump: 1 }, show: 3 },
  { t: '16:10', n: '打掃時間', w: 4, B: .37, c: 18, f: { copy: 3, run: 1, snack: 1, boss2: 1, hw: 1 } },
  { t: '17:10', n: '第八節', w: 4, B: .35, c: 20, f: { phone: 1, sleep: 1, chat: 1, note: 1, hw: 1, snack: 1, dead: 1, run: 1, jump: 1, copy: 1, good: 1, boss2: 1 } },
  { t: '18:00', n: '段考週', w: 5, B: .35, c: 18, boss: 1, f: { boss: 0, note: 1, hw: 1, dead: 1, run: 1, jump: 1, copy: 1, boss2: 1 } }
];
/* 切具：n 名稱、p 要幾個章 */
const FT = [['紅筆', 0], ['三十公分尺', 30], ['三角板', 60], ['板擦', 100], ['粉筆', 150], ['點名簿', 210], ['家政課菜刀', 280], ['指揮棒', 360], ['掃把', 450], ['麥克風', 560], ['金色紅筆', 700], ['雷射筆', 900]];
/* 老師：h 髮型、hc 髮色、s 膚色、c 衣服、g 眼鏡 */
const FP = [
  { n: '班導', h: 'bob', hc: '#4a2f27', s: '#ffd9b8', c: '#5b8fd6', c2: '#ffffff', g: 1 },
  { n: '體育老師', h: 'cap', hc: '#2b2a33', s: '#e2a877', c: '#e5533d', c2: '#fff3c4', g: 0 },
  { n: '美術老師', h: 'bun', hc: '#8a4b2f', s: '#ffe0c6', c: '#7a62b8', c2: '#ffd24d', g: 0 },
  { n: '資深老師', h: 'old', hc: '#d9d9de', s: '#f2c9a2', c: '#4f6f5a', c2: '#f2e6cf', g: 1 }
];
const FS = [['課間操', '第 3 關'], ['合唱比賽', '第 6 關'], ['大隊接力', '第 9 關'], ['放學舞會', '第 12 關']];
/* 一條魚的跳法：每一步 [從, 到, 幾拍, 高度, 狀態]。位置 0 是切割墊，-6 是畫面外。最後一步落在 0。 */
function fishPath(k, hard, rnd, ph) {
  const r = (a, b) => a + (b - a) * rnd(), o = [], go = (a, b, d = 1, h = 95) => { const s = b > a ? 1 : -1; for (let x = a; x !== b; x += s) o.push([x, x + s, d, h, 'hop']); };
  const w = (x, d, s) => o.push([x, x, d, 0, s]), feint = () => o.push([-1, -1, 1.15, 125, 'feint']);
  if (k === 'boss') k = ['late', 'hw', 'note'][ph - 1];
  if (k === 'phone') { const s = rnd() < .6 ? -2 : -1; go(-6, s); w(s, r(1.2, hard ? 3.4 : 2.2), 'look'); go(s, 0); }
  else if (k === 'sleep') { go(-6, -1); w(-1, r(1.5, hard ? 5 : 3.6), 'zzz'); w(-1, .7, 'wake'); go(-1, 0); }
  else if (k === 'note') { const b = rnd() < .5 ? -2 : -3; go(-6, -1); go(-1, b, .85, 70); go(b, 0, .95); }
  else if (k === 'hw') { go(-6, -1); for (let i = rnd() < .55 ? 1 : 2; i--;) feint(); if (hard && rnd() < .4) w(-1, r(.4, 1.2), 'look'); go(-1, 0); }
  else if (k === 'snack') { go(-6, -4); let x = -4; while (x < -1) { const s = Math.min(rnd() < .5 ? .5 : 1, -1 - x); o.push([x, x + s, s < 1 ? .62 : 1, s < 1 ? 45 : 100, 'hop']); if (rnd() < .3) w(x + s, r(.5, 1.3), 'eat'); x += s; } o.push([-1, 0, rnd() < .5 ? .75 : 1.15, 95, 'hop']); }
  else if (k === 'dead') { go(-6, -1); w(-1, r(1.6, hard ? 5.4 : 4), 'dead'); o.push([-1, 0, .9, 120, 'hop']); }
  else if (k === 'run') { w(-6, 1.5, 'ready'); for (const x of [-6, -4, -2]) o.push([x, x + 2, 1, 62, 'dash']); }
  else if (k === 'jump') { go(-6, -2); w(-2, .6, 'crouch'); o.push([-2, 0, r(2, hard ? 3.1 : 2.6), 235, 'high']); }
  else if (k === 'boss2') { const s = rnd() < .5 ? -2 : -1; go(-6, s, 1.1, 40); w(s, r(.8, 2), 'stare'); go(s, 0, 1.1, 40); }
  else go(-6, 0, k === 'late' ? .95 : 1);
  return o;
}
/* 一步裡前 78% 在空中，後 22% 貼著地面。該下刀的時間是落地後一點點。 */
const FAIR = .78;
function fishTime(path, B) { let t = 0; for (let i = 0; i < path.length - 1; i++) t += path[i][2] * B; return t + path[path.length - 1][2] * B * FAIR + .035; }
/* 排出一關的魚。T 是該下刀的時間 */
function fishPlan(L, rnd, t0 = .4) {
  const q = [], ks = Object.keys(L.f), tot = ks.reduce((a, k) => a + L.f[k], 0), list = [], hard = L.B < .4;
  const pickK = () => { let v = rnd() * tot; for (const k of ks) if ((v -= L.f[k]) < 0) return k; return ks[ks.length - 1]; };
  for (let i = 0; i < L.c; i++) { let k = L.boss ? pickK() : i < 1 ? ks[0] : pickK(); const n = list.length; if (n > 1 && list[n - 1] === k && list[n - 2] === k && ks.length > 1) k = ks.find(x => x !== k && L.f[x] > 0) || k; list.push(k); }
  let T = t0 + 2.5 * L.B, side = 1, ease = 0;
  const put = (k, dir, minT, ph) => { const path = fishPath(k, hard, rnd, ph), B = L.B * (k === 'boss' ? 1.12 : 1), d = fishTime(path, B), at = Math.max(T - 2.5 * L.B, minT - d); T = at + d; q.push({ k: FI[k], at, T, path, B, dir, ph: ph || 0, ok: !!FK[FI[k]].ok }); };
  list.forEach((k, i) => {
    if (L.show !== undefined && i === Math.ceil(L.c / 2)) { q.push({ show: L.show, at: T + .9 }); T += .9 + 2.5 * L.B + .3; }
    if (L.B < .43 && rnd() < .35) side = -side;
    const gap = Math.max(.75, 1.7 * L.B);
    if (k === 'chat') { put(k, side, T + gap); const a = q[q.length - 1]; T = a.T + Math.max(.4, L.B); q.push({ ...a, at: a.at + T - a.T, T }); }
    else if (k === 'copy') { put(k, side, T + gap); const a = q[q.length - 1]; T = a.T + Math.max(.44, L.B * (rnd() < .5 ? 1 : 1.5)); q.push({ ...a, at: a.at + T - a.T, T, dir: -side }); }
    else put(k, side, T + gap);
  });
  if (L.boss) { T += 1; for (let ph = 1; ph < 4; ph++) { put('boss', ph === 2 ? -1 : 1, T + 1.3, ph); } }
  return q;
}
if (typeof module !== 'undefined') module.exports = { FK, FL, FT, fishPath, fishTime, fishPlan, FI };
