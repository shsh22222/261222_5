'use strict';
/* ============================================================
   show.js  視聴率・ゴールデンタイム・せまる仕掛け・深夜放送
   ============================================================ */

/* ---------- 視聴率 (0〜100) ---------- */
const goldMax = () => (G.bs === 'fight' ? 300 : 480) + 240 * PK('long');
function rate(n) {
  if (G.sim || !G.run) return;
  if (n < 0) { G.combo = 0; if (G.gold <= 0) G.rt = Math.max(0, G.rt + n); return; }
  if (G.gold > 0) { G.gold = Math.min(goldMax(), G.gold + n * .8); return; }
  G.rtQ = 0; G.rt = Math.min(100, G.rt + n); if (G.rt >= 100) golden();
}
function golden() {
  const P = G.P; G.gold = goldMax(); G.run.gold++; G.stop = 14; G.flash = calm ? 0 : 14; Snd.boost(1); sfx('fan'); buzz([30, 30, 30, 30, 90]);
  banner('視聴率100%', 'ゴールデンタイム！'); for (const r of [30, 50, 70]) fxRing(P.cx, P.cy, '#ffd93b', r);
}
function goldenEnd() { G.gold = 0; G.rt = 20; Snd.boost(0); sfx('off'); }
function comboKill(e) {
  G.combo++; G.comboT = 170; G.run.maxc = Math.max(G.run.maxc, G.combo); rate((e.D.big ? 20 : 6) + Math.min(G.combo, 8) * 1.5);
  if (G.combo > 1) G.fx.push({ k: 'txt', s: 'X' + G.combo, x: e.x + e.w / 2, y: e.y - 12, c: G.combo > 4 ? '#ff6a2b' : '#ffd93b', t: 0, l: 44, z: G.combo > 2 ? 2 : 1 }); if (G.combo % 5 === 0) drop('O', e.x + e.w / 2, e.y);
  if (PK('live') && G.run.kill % Math.max(1, 5 - PK('live')) === 0) { G.P.hp = Math.min(G.P.max, G.P.hp + 1); G.fx.push({ k: 'txt', s: '+1', x: G.P.cx, y: G.P.y - 4, c: '#7dffb0', t: 0, l: 34 }); }
}
function updateShow(talk) {
  if (G.comboT > 0 && --G.comboT === 0) G.combo = 0; if (talk) return;
  G.run.rs += G.gold > 0 ? 100 : G.rt; G.run.rn++;
  if (G.gold > 0) { if (--G.gold <= 0) goldenEnd(); else if (G.T % 4 === 0 && !G.P.dead) G.fx.push({ k: 'p', x: G.P.cx + rnd(-9, 9), y: G.P.y + rnd(G.P.h), vx: 0, vy: -.7, g: 0, s: 2, c: pick(['#fff3a0', '#ffd93b', '#fff']), t: 0, l: 18 }); }
  else if (++G.rtQ > 200) G.rt = Math.max(0, G.rt - .04);
}
const avgRate = r => r.rn ? Math.round(r.rs / r.rn * 10) / 10 : 0;

/* ---------- 録画ゴースト: 自分の最速の動きを 録画して いっしょに走らせる ---------- */
const GK = 'remoblast.gh.', GPO = ['idle0', 'idle1', 'blink', 'jump', 'fall', 'wall', 'hurt', 'slide', 'run0', 'run1', 'run2', 'run3', 'run4', 'run5', 'run6', 'run7'];
function ghostLoad(def, opt) { G.gh = null; G.run.tr = opt.arena ? null : []; if (opt.arena || !SAVE.opt.ghost) return; try { const a = JSON.parse(localStorage.getItem(GK + def.id) || 'null'); if (Array.isArray(a) && a.length > 30) G.gh = a; } catch (e) { } }
function ghostRec() { const t = G.run.tr, P = G.P; if (!t || G.run.time % 4 || t.length > 21600) return; t.push(Math.round(P.cx), Math.round(P.y + P.h), Math.max(0, GPO.indexOf(P.pose())) * 2 + (P.dir > 0 ? 1 : 0)); }
function ghostSave(id, rec) { try { if (G.run.tr && G.run.tr.length && (rec || !localStorage.getItem(GK + id))) localStorage.setItem(GK + id, JSON.stringify(G.run.tr)); } catch (e) { } }
function ghostDraw(g, cx, cy) {
  const a = G.gh; if (!a || G.bs || !G.run.time) return; const i = Math.floor(G.run.time / 4) * 3; if (i + 5 >= a.length) return; const k = G.run.time % 4 / 4, near = Math.abs(a[i + 3] - a[i]) < 40 && Math.abs(a[i + 4] - a[i + 1]) < 40, x = (near ? lerp(a[i], a[i + 3], k) : a[i]) - cx, y = (near ? lerp(a[i + 1], a[i + 4], k) : a[i + 1]) - cy; if (x < -20 || x > G.VW + 20) return;
  g.globalAlpha = .42; drawHero(g, x, y, a[i + 2] % 2 ? 1 : -1, GPO[a[i + 2] >> 1], 'n', 0, 'i'); g.globalAlpha = .8; if ((G.run.time >> 4) % 3) text(g, 'BEST', Math.round(x - 7), Math.round(y - 42), '#7df4ff'); g.globalAlpha = 1;
}

/* ---------- せまる仕掛け (ようがん・砂嵐の上昇、なだれ) ---------- */
const RISE = { lava: 'ようがんが せまってくる！ のぼれ！', noise: '砂嵐が せまってくる！ のぼれ！', snow: 'なだれだ！ 右へ にげろ！' };
/* 入口の左 10マスぶんまで 流れこむ */
const inRise = (r, x) => r && x > (r.s.x - (r.x ? 0 : 10)) * TS && x < (r.s.x + r.s.w) * TS;
function chaseHit(P) { const r = G.rise; if (!inRise(r, P.cx)) return null; return r.x ? (P.x < r.p - 3 ? '~' : null) : (P.y + P.h > r.p + 7 ? '~' : null); }
function updateRise() {
  const P = G.P, s = segAt(P.cx), k = s.rise; let r = G.rise; if (P.dead) return; if (!k) return;
  if (!r || r.s !== s) {
    if (k === 'snow' ? P.cx < (s.x + 4) * TS : P.y + P.h > (s.y + s.h - 6) * TS) return;
    r = G.rise = { s, k, x: k === 'snow', t: 0, p: k === 'snow' ? s.x * TS - 70 : (s.y + s.h) * TS + 24 }; toast(RISE[k], 170); sfx('warn2'); G.shake = 10; return;
  }
  const d = { easy: .72, normal: 1, hard: 1.2 }[SAVE.opt.diff]; if (++r.t < 50) return; if (r.t % 40 === 0) sfx('rumble');
  if (r.x) { const gap = P.x - r.p; r.p = Math.min((s.x + s.w) * TS - 40, r.p + (gap > 150 ? 3.4 : gap > Math.min(95, G.VW * .3) ? 1.75 : 1.15) * d); if (r.t % 5 === 0) G.shake = Math.max(G.shake, 2); }
  else { const gap = r.p - P.y - P.h; r.p = Math.max((s.y + 12) * TS, r.p - (gap > 125 ? 1.4 : .42) * d); }
}
function riseBack() { const r = G.rise, P = G.P; if (!inRise(r, P.sx + 6)) return; r.t = 0; if (r.x) r.p = Math.min(r.p, P.sx - 100); else r.p = Math.max(r.p, P.sy + P.h + 78); }
let NZ; function noiseTiles() { return NZ || (NZ = [0, 1, 2, 3].map(k => layer(64, 64, p => { for (let y = 0; y < 64; y += 2) for (let x = 0; x < 64; x += 2) { const h = hash(x + k * 131, y * 7 + k); p.r(x, y, 2, 2, h < .4 ? '#2a2f4a' : h < .7 ? '#7c84a4' : '#e6e9f4'); } }))); }
function drawNoise(g, x0, y0, w, h, T) { const N = noiseTiles()[(T >> 1) % 4]; g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip(); for (let y = y0; y < y0 + h; y += 64) for (let x = x0; x < x0 + w; x += 64) g.drawImage(N, Math.round(x), Math.round(y)); g.restore(); }
/* 上昇物は地形の後ろ、なだれは手前に描く */
function drawRise(g, cx, cy, front) {
  const r = G.rise, T = G.T; if (!r || r.x !== front) return; const p = new Pen(g), x0 = Math.max(0, (r.s.x - (r.x ? 0 : 10)) * TS - cx), x1 = Math.min(G.VW, (r.s.x + r.s.w) * TS - cx); if (x1 <= x0) return;
  if (!r.x) {
    const y = r.p - cy; if (y > G.VH) return; if (r.k === 'noise') { drawNoise(g, x0, y, x1 - x0, G.VH - y, T); p.r(x0, y, x1 - x0, 2, '#fff'); for (let x = x0; x < x1; x += 6) if (hash(x, T >> 1) < .4) p.r(x, y - 3 - hash(T, x) * 6, 3, 3, '#e6e9f4'); return; }
    p.r(x0, y + 6, x1 - x0, G.VH - y, '#f0561a'); for (let x = Math.floor(x0); x < x1; x += 4) { const w = Math.round(Math.sin(T * .08 + (x + cx) * .05) * 2.4) + 4; p.r(x, y + w, 4, 14, '#f0561a').r(x, y + w, 4, 2, '#ffe07a').r(x, y + w + 2, 4, 3, '#ffa02e'); }
    for (let i = 0; i < 7; i++) { const k = (T * .012 + hash(i, 5)) % 1; p.r(lerp(x0, x1, hash(i, Math.floor(T * .012 + hash(i, 5)))), y - k * 46, 2, 2, '#ffb02e'); } return;
  }
  const x = r.p - cx, top = r.s.y * TS - cy; if (x < -30) return; p.r(0, 0, Math.max(0, x - 12), G.VH, '#eaf6ff');
  for (let i = 0; i < 13; i++) { const y = top + 26 + i * 16, q = Math.sin(T * .19 + i * 1.7) * 5, R = 17 + (i * 7 % 5); p.e(x - 12 + q, y, R + 3, R + 1, '#9fcdea').e(x - 15 + q, y - 1, R + 2, R, '#eaf6ff').e(x - 19 + q, y - 4, R - 6, R - 7, '#ffffff'); }
  for (let i = 0; i < 10; i++) p.r(x + hash(i, T >> 2) * 26, hash(T >> 2, i) * G.VH, 3, 3, '#fff');
}

/* ---------- ザッピング回廊: 4秒ごとに世界のチャンネルが変わる ---------- */
const ZAP = ['ice', 'fire', 'wind', 'elec'], zapNow = () => ZAP[Math.floor(G.T / 240) % 4], zapT = () => G.T % 240;
function viewTheme() { const b = G.boss; if (b && b.id === 'tv' && b.phase === 1 && b.chn && (G.bs === 'fight' || G.bs === 'talk')) return b.chn; return G.P && segAt(G.P.cx).zap ? zapNow() : G.L.th; }
function darkness01() { const s = segAt(G.P.cx); if (s.dark) return 1; if (s.zap) return zapNow() === 'elec' ? .8 : 0; if (s.flash) { const u = G.T % 210; return u < 26 ? .1 + u / 40 : 1.04; } return 0; }

/* ============================================================
   深夜放送  … 毎回ちがう番組を見つづけるモード
   ============================================================ */
/* 番組表のマーク = 強化。何回も選べるものは重なる */
const PERK = {
  multi: { m: '多', n: '音声多重', d: '通常ショットが 3方向に広がる', max: 1 },
  back: { m: '双', n: '双方向', d: '後ろにも 同時にショット', max: 1 },
  home: { m: '字', n: '字幕つき', d: '弾が 敵のほうへ 曲がる', max: 1 },
  rapid: { m: 'S', n: 'ステレオ', d: '連射が はやくなる', max: 2 },
  dmg: { m: 'デ', n: 'データ放送', d: 'ショットの威力 +1', max: 3 },
  fast: { m: '速', n: 'ニュース速報', d: '移動とダッシュが 12%はやい', max: 2 },
  dj: { m: '二', n: '二か国語', d: '空中で もう1回 ジャンプ', max: 1 },
  rec: { m: '録', n: '録画予約', d: 'パワーが 40%はやく たまる', max: 1 },
  movie: { m: '映', n: '映画', d: '特大ショットが 爆発する', max: 1 },
  long: { m: '延', n: '延長放送', d: 'ゴールデンタイム +4秒', max: 2 },
  just: { m: '解', n: '解説つき', d: 'ジャストよけが 成功しやすく、体力も +1', max: 1 },
  live: { m: '生', n: '生放送', d: '敵を何体か倒すたび 体力 +1', max: 2 },
  free: { m: '無', n: '無料放送', d: '色ボタン武器の消費が 半分', max: 1 },
  re: { m: '再', n: '再放送', d: 'やられても 1回だけ その場で復活', max: 3 },
  shop: { m: '販', n: 'テレビ通販', d: 'もらえるネジが 2倍', max: 1 },
  hp: { m: '満', n: '満充電', d: '体力の最大値 +6、さらに全回復', max: 9 }
};
const PK = k => G.run && G.run.deep ? G.run.deep.perks[k] || 0 : SAVE.gift[k] === 1 ? 1 : 0;
function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayJ = () => { const d = new Date(); return `${d.getMonth() + 1}月${d.getDate()}日`; };

/* 本編の区画を部品にする。縦の区画は のぼり/くだり を自動で見分ける */
let POOL; function deepPool() {
  if (POOL) return POOL; POOL = []; LEVELS.forEach((L, li) => {
    let ex = 0; L.segs.forEach((s, i) => { const m = parseMap(s.m), tall = m.h > 13, down = tall && s.y === ex; if (!s.zap) POOL.push({ id: L.id + i, tier: li === 0 ? 0 : li === 5 ? 2 : li > 5 ? (i < 2 ? 1 : 2) : i < 3 ? 0 : 1, s, m, t: tall ? (down ? 'down' : 'up') : 'flat' }); ex = down ? s.y + m.h - 13 : s.y; });
  }); return POOL;
}
const DSTART = ('...........\n').repeat(9) + '..P........\n###########\n###########\n###########';
const DGOAL = ('................\n').repeat(8) + '.....ooo........\n..........@.....\n' + ('################\n').repeat(3).trimEnd();
/* n番目の枠を組み立てる。同じ種なら 誰が遊んでも同じ */
function deepDef(D) {
  const R = rng(D.seed + D.n * 7919), pk = a => a[Math.floor(R() * a.length)], n = D.n; let th; do th = pk(['sofa', 'ice', 'fire', 'wind', 'elec', 'tv', 'yu', 'kou', 'vhs']); while (th === D.lastTh);
  const len = n < 3 ? 2 : n < 9 ? 3 : 4, segs = [{ y: 0, m: DSTART }]; let y = 0; const used = new Set(D.used);
  for (let i = 0; i < len; i++) {
    let c = deepPool().filter(q => !used.has(q.id) && q.tier <= (n < 3 ? 0 : n < 6 ? 1 : 2) && (q.t === 'flat' || i > 0 && segs[segs.length - 1].t === 'flat')); if (!c.length) { used.clear(); i--; continue; } const q = pk(c); used.add(q.id);
    const rows = q.m.rows.map(r => r.replace(/[PC?]/g, '.').replace(/T/g, 'O').split(''));
    for (let k = Math.min(9, Math.floor(n * .7)); k > 0; k--) for (let a = 0; a < 12; a++) { // 進むほど敵がふえる
      const x = 8 + Math.floor(R() * (q.m.w - 12)), r = 3 + Math.floor(R() * (q.m.h - 5)); if (rows[r][x] === '.' && '#i'.includes(rows[r + 1][x]) && rows[r - 1][x] === '.' && rows[r - 2][x] === '.' && '#i'.includes(rows[r + 1][x - 1])) { rows[r][x] = pk(n < 5 ? ['b', 'p', 'd'] : n < 9 ? ['b', 'p', 'd', 'k', 'q', 'V'] : ['p', 'R', 'q', 'V', 'k', 'y']); break; }
    }
    if (q.t === 'up') y -= q.m.h - 13; segs.push({ y, t: q.t, dark: q.s.dark, flash: q.s.flash, rise: q.s.rise, water: q.s.water, tide: q.s.tide, pause: q.s.pause, m: rows.map(r => r.join('')).join('\n') }); if (q.t === 'down') y += q.m.h - 13;
  }
  segs.push({ y, m: DGOAL }); D.used = [...used].slice(-24); D.lastTh = th;
  return { id: 'deep', th, deep: 1, name: '深夜放送', song: th, segs, hall: 0, par: 99, col: '#241d38' };
}
const DEEP_BOSS = [1, 2, 3, 4, 0, 6, 7, 8];
const isBossN = n => n % 4 === 0;
function startDeep(daily) {
  const seed = daily ? +dayKey().replace(/-/g, '') * 31 : Math.floor(Math.random() * 1e9), D = { seed, daily, n: 1, perks: {}, used: [], bo: Math.floor(rng(seed + 5)() * DEEP_BOSS.length), picks: 0 };
  G.run = newRun(1); G.run.deep = D; G.opt = {}; loadDeep(null); banner(daily ? '特番' : '深夜', daily ? dayJ() + 'の特番' : '深夜放送');
}
function loadDeep(keep) {
  const D = G.run.deep, B = isBossN(D.n); G.run.taken = new Set(); G.run.cp = null; const def = B ? LEVELS[DEEP_BOSS[(D.bo + D.n / 4) % DEEP_BOSS.length]] : deepDef(D);
  loadLevel(def, { arena: B, keep }); G.st = 'play'; showUI(null); layout(); updateColors(); G.wipe = { t: 0, n: 28, in: 1 }; Snd.play(def.song); sfx('on'); if (keep) banner(`第${D.n}枠`, B ? 'ボス出演！' : pick(['このあとすぐ', 'まだまだ続く', '眠れない夜に', '見のがし厳禁', '予定を変更して放送']));
}
/* 深夜放送で 新番組の区画に入ったら、規則を ひとこと出す */
function ruleTip(s) { const D = G.run.deep; if (!D || D.seg === s) return; D.seg = s; const k = s.pause ? 'pause' : s.water !== undefined ? 'water' : s.rows.some(r => /[Xw]/.test(r)) ? 'rw' : ''; D.tip = D.tip || {}; if (!k || D.tip[k]) return; D.tip[k] = 1; toast({ pause: '止まると 時間も止まる！', water: '湯の中は 何度でも ジャンプ！', rw: 'ジャンプすると 紅白の床が 入れかわる！' }[k], 200); }
function deepClear() { if (G.wipe || G.P.dead) return; const P = G.P; P.win = 1; P.vx = 0; sfx('check'); G.wipe = { t: -26, n: 26, out: 1, cb: deepPick }; }
function deepPick() {
  const D = G.run.deep, R = rng(D.seed + D.n * 104729 + 11), P = G.P; let a = Object.keys(PERK).filter(k => PK(k) < PERK[k].max && (k !== 'free' || WK.some(w => SAVE.wp[w]))); const c = []; while (c.length < 3 && a.length) { const k = a.splice(Math.floor(R() * a.length), 1)[0]; c.push(k); }
  if (isBossN(D.n)) P.hp = Math.min(P.max, P.hp + Math.ceil(P.max * .4)); G.st = 'pick'; Snd.boost(0); G.gold = 0; Snd.play('select'); showUI('pick', { c, n: D.n, hp: P.hp, max: P.max });
}
function deepNext(k) { const D = G.run.deep, P = G.P; D.perks[k] = PK(k) + 1; if (k === 'hp') { P.max += 6; P.hp = P.max; } if (k === 're') P.spare = (P.spare || 0) + 1; D.n++; sfx('get'); loadDeep(P); }
function deepEnd() {
  const r = G.run, D = r.deep, av = avgRate(r), b = D.daily ? (SAVE.daily && SAVE.daily.d === dayKey() ? SAVE.daily : { d: dayKey(), n: 0, r: 0 }) : SAVE.deep, rec = D.n > b.n || D.n === b.n && av > b.r; if (rec) { b.n = D.n; b.r = av; } if (D.daily) SAVE.daily = b; else SAVE.deep = b;
  const bonus = (D.n - 1) * 12; SAVE.screw += r.screw + bonus; persist(); G.st = 'result'; telop(null); Snd.boost(0); G.gold = 0; Snd.play('select'); showUI('deepend', { n: D.n, av, rec, r, bonus, daily: D.daily, perks: D.perks, best: b });
}
function shareText(d) { return `リモブラスト ${d.daily ? dayJ() + 'の特番' : '深夜放送'}\n第${d.n}枠まで放送！ 平均視聴率 ${d.av}%\n倒した家電 ${d.r.kill}台・最大${Math.max(1, d.r.maxc)}連続${Object.keys(d.perks).length ? '\nマーク ' + Object.entries(d.perks).map(([k, n]) => `[${PERK[k].m}]${n > 1 ? '×' + n : ''}`).join('') : ''}`; }
async function share(txt) {
  try { if (navigator.share && Input.touch) { await navigator.share({ text: txt }); return 'ok'; } } catch (e) { if (e && e.name === 'AbortError') return 'ok'; }
  try { await navigator.clipboard.writeText(txt); return 'copy'; } catch (e) { return 'ng'; }
}

/* ---------- 視聴者の声 ---------- */
function voice(d) {
  const r = d.r, L = []; if (r.dmg === 0) L.push(['一度も やられそうに ならないので、逆に ハラハラしました。', '電気店・店主']); if (r.just >= 8) L.push([`よけるところを 数えていたら ${r.just}回でした。よけるのが 本編ですか？`, '数えるのが好き・小4']); if (r.miss >= 4) L.push(['何度 倒れても 立ちあがる姿に 勇気をもらい、宿題を やりました。', '匿名希望・小3']);
  if (r.gold >= 2) L.push(['まぶしくて サングラスを かけて 見ました。', 'ゴールデン家・母']); if (r.maxc >= 7) L.push([`${r.maxc}台 連続のところで お茶を ふきました。`, 'お茶の間・祖父']); if (d.rk === 'S') L.push(['録画を 3回 見ました。4回目も 見ます。', '録画魔・会社員']); if (d.sec < (d.def.par || 99) * .6) L.push(['トイレに 行っているあいだに 終わっていました。', '間に合わず・父']);
  if (r.screw < 15) L.push(['ネジを もっと 拾ってほしい。もったいない。', '町の でんき屋']); L.push(...{ sofa: [['うちの ソファの下も のぞいてみたら 靴下が 出てきました。', '片づけ中・主婦']], ice: [['見ているだけで 寒くなり、毛布を 出しました。', '寒がり・大学生']], fire: [['番組を 見て 食パンを 買いに 走りました。', '朝食派・中2']], wind: [['うちの 扇風機が テレビに 向かって うなずいていました。', '風の強い町・農家']], yu: [['見おわったら お風呂が わいていました。だれが…？', '長風呂・祖母']], kou: [['家族で 紅と白に わかれて おうえんし、だれも 口を きいてくれません。', '白組・父']], vhs: [['手に汗を にぎって 止まっていたら 番組も 止まっていました。', 'まばたき禁止・中1']], elec: [['3秒で できる料理だけで 1週間 すごしました。', 'レンジ党・一人ぐらし']] }[d.def.id] || []);
  return L[Math.floor(Math.random() * Math.min(L.length, 3))];
}
