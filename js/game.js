'use strict';
/* ============================================================
   game.js  セーブ・進行・カメラ・HUD・メインループ
   ============================================================ */
const KEY = 'remoblast.v1';
const FRESH = () => ({ clear: {}, wp: {}, screw: 0, up: {}, tapes: {}, best: {}, rank: {}, rate: {}, seen: 0, end: 0, rush: 0, skin: '', cm: 0, deep: { n: 0, r: 0 }, daily: null, gift: {}, rush8: 0, mono: 0 });
const SAVE = Object.assign(FRESH(), { opt: { bgm: 7, se: 8, auto: true, diff: 'normal', vib: true, shake: true, crt: true, flip: false, bsz: 0, bup: 0, dbl: false, ghost: true } });
try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) { const o = Object.assign({}, SAVE.opt, s.opt); Object.assign(SAVE, s); SAVE.opt = o; if (!DIFF[o.diff]) o.diff = 'normal'; } } catch (e) { }
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) { } };
const UP = k => SAVE.up[k] || 0;
const tapeCount = () => Object.values(SAVE.tapes).reduce((a, t) => a + t.length, 0);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

let cv, g2;
/* ---------- ステージ開始 ---------- */
const newRun = i => { G.rt = G.gold = G.combo = 0; Snd.boost(0); return { i, time: 0, dmg: 0, miss: 0, screw: 0, kill: 0, cp: null, taken: new Set(), tapes: new Set(), rush: null, just: 0, gold: 0, maxc: 0, rs: 0, rn: 0 }; };
function startLevel(i, opt = {}) {
  const def = LEVELS[i]; G.run = newRun(i); G.run.rush = opt.rush || null; G.opt = opt; loadLevel(def, opt); ghostLoad(def, opt); G.st = 'play'; showUI(null); Snd.play(def.song); G.wipe = { t: 0, n: 34, in: 1 }; sfx('on');
  document.body.dataset.st = 'play'; layout(); updateColors(); if (!opt.arena) { banner(def.ch ? `${def.ch}ch` : '予告編', def.name); const w = WK.find(k => SAVE.wp[k]); if (w && !SAVE.hintW) { SAVE.hintW = 1; persist(); setTimeout(() => toast(Input.touch ? `「${WPN[w].key}」ボタンで ${WPN[w].n} が つかえる！` : `${WK.indexOf(w) + 1} キーで ${WPN[w].n} が つかえる！`, 240), 2600); } }
}
const CHUNK = {};
function loadLevel(def, opt = {}) {
  G.L = buildLevel(def, opt); G.en = []; G.ps = []; G.es = []; G.fx = []; G.it = []; G.boss = null; G.bs = ''; G.wind = 0; G.slow = 0; G.stop = 0; G.offQ = 0; G.doorA = 0; G.hint = 0; G.focus = 0; G.combo = 0; G.rew = null; G.rise = null; G.iceF = 0; G.hist = []; G.rw = 0; G.body = null; G.tub = G.tubT = 0; G.still = false; G.zt = 0; G.vth = G.L.th; setupTraps(G.L); let P = null, n = 0; const old = opt.keep;
  for (const e of G.L.ents) {
    const x = e.tx * TS + 8, y = (e.ty + 1) * TS; if (e.k === 'P') P = { x, y }; else if (ENEMY[e.k]) spawnEnemy(e.k, x, y, e.id);
    else if ('oOhHeT'.includes(e.k)) { const id = e.k === 'T' ? n++ : 0, had = e.k === 'T' && (SAVE.tapes[def.id] || []).includes(id); if (!G.run.taken.has(e.id) && !had) G.it.push({ k: e.k, x: x - 5, y: y - 13, w: 10, h: 10, vx: 0, vy: 0, t: 0, fix: 1, id: e.id, n: id }); }
  }
  const ck = def.deep ? 'deep' + G.run.deep.seed + '/' + G.run.deep.n : def.id + (opt.arena ? 1 : 0); if (CHUNK.k === ck) { G.L.chunks = CHUNK.c; G.L.ct = CHUNK.t; } else { for (let i = 0; i < G.L.W / 16; i++) chunk(i); CHUNK.k = ck; CHUNK.c = G.L.chunks; CHUNK.t = G.L.ct; if (!G.sim) zapReady(G.L); for (const k in HP) for (const q of [0, 1]) heroSprite(k, 'n', q, SAVE.skin === 'gold'); } // 地形とキャラを先に描いて動作を軽くする
  if (opt.arena) P = { x: G.L.A.x0 + 24, y: G.L.A.y }; if (G.run.cp) { P = G.run.cp; const c = G.traps.find(t => t.k === 'C' && t.id === P.id); if (c) c.on = true; }
  G.P = new Player(P.x, P.y); if (old) { G.P.hp = Math.min(G.P.max, old.hp + (G.run.deep ? 3 : 6)); G.P.en = old.en; G.P.spare = old.spare; } G.cam.lx = 0; camera(true); G.dark = darkness01();
}
/* 世界が切りかわる場面は、4色ぶんの地形を先に描いておく */
function zapReady(L) { const T = L.segs.filter(s => s.zap).map(s => [s.x - 14, s.x + s.w + 14]); if (L.def.boss === 'tv') T.push([L.A.seg.x - 4, L.A.seg.x + L.A.seg.w + 4]); for (const [a, b] of T) for (const th of ZAP) { BGC[th] = BGC[th] || BGS[th](); for (let i = Math.max(0, Math.floor(a / 16)); i <= Math.min(Math.ceil(L.W / 16) - 1, Math.floor(b / 16)); i++) chunk(i, th); } }
/* ---------- 武器 ---------- */
function setWeapon(k) { const P = G.P; if (G.st !== 'play' || !P || P.dead) return; if (!SAVE.wp[k]) { sfx('no'); return; } P.wpn = P.wpn === k ? 'n' : k; P.ch = 0; sfx('chan'); fxRing(P.cx, P.cy, PAL[P.pal].M, 20); updateColors(); }
function cycleWeapon(d) { const o = ['n', ...WK.filter(k => SAVE.wp[k])], i = o.indexOf(G.P ? G.P.wpn : 'n'), k = o[(i + d + o.length) % o.length]; if (o.length < 2) return; if (k === 'n') setWeapon(G.P.wpn); else setWeapon(k); }
/* ---------- カメラ ---------- */
function camera(snap) {
  const P = G.P, L = G.L, s = segAt(P.cx), C = G.cam, vw = G.VW, vh = G.VH; C.lx += ((P.slide ? 0 : P.dir * vw * .09) - C.lx) * .05; let x = clamp(P.cx - vw / 2 + C.lx, 0, L.W * TS - vw); const A = L.A;
  if (G.bs) { const w = A.x1 - A.x0 + 32; x = w <= vw ? A.cx - vw / 2 : clamp(x, A.x0 - 16, A.x1 + 16 - vw); x = Math.max(0, x); }
  const top = s.y * TS, bot = (s.y + s.h) * TS - vh, y = bot <= top ? bot : clamp(P.cy - vh * .56, top, bot);
  if (snap) { C.x = x; C.y = y; } else { C.x += clamp(x - C.x, -7, 7); C.y += clamp((y - C.y) * .14, -7, 7); if (Math.abs(y - C.y) < .5) C.y = y; }
}
/* ---------- ボスの流れ ---------- */
function bossFlow(slow) {
  const P = G.P, L = G.L, A = L.A; if (!A) return; if (!G.bs) { if (P.cx > A.x0 + 10 && !P.dead) { L.shut = true; G.bs = 'in'; G.bt = 0; sfx('door'); Snd.stop(); P.ch = 0; G.doorA = 1; if (P.x < A.x0 + 2) P.x = A.x0 + 2; } return; }
  G.bt++; const b = G.boss;
  if (G.bs === 'in' && G.bt === 40) { G.bs = 'warn'; G.bt = 0; sfx('warn'); telop('まもなく ボス放送です', 'warn', 96); }
  else if (G.bs === 'warn' && G.bt > 96) { const B = G.boss = new Boss(L.def.boss); B.hp = 0; B.y0 = B.y; B.y = A.top - 60; B.face(); G.bs = 'drop'; G.bt = 0; }
  else if (G.bs === 'drop') { b.t++; b.vy = Math.min(b.vy + .3, 7); b.y += b.vy; if (b.y >= b.y0) { b.y = b.y0; b.vy = 0; G.shake = 8; sfx('stomp'); fxDust(b.cx, A.y, 0, 12); G.bs = 'talk'; G.bt = 0; telop(b.D.line, 'boss', 0, b.D); } }
  else if (G.bs === 'talk') { b.t++; if (G.bt > (G.run.rush || G.run.deep ? 80 : 150)) { G.bs = 'fill'; G.bt = 0; telop(null); } }
  else if (G.bs === 'fill') { b.t++; if (G.bt % 2 === 0 && b.hp < b.max) { b.hp++; if (G.bt % 4 === 0) sfx('tick'); } if (b.hp >= b.max && G.bt > 30) { G.bs = 'fight'; Snd.play(b.phase === 2 ? 'last' : 'boss'); } }
  else if (G.bs === 'fight') { if (!slow) b.update(); }
  else if (G.bs === 'dead') { b.t++; if (G.bt < 130) { if (G.bt % 8 === 0) { boom(b.x + rnd(b.w), b.y + rnd(b.h), 16, pick(['#ffb02e', '#ff5a2e'])); sfx('boom'); G.shake = 5; } b.fl = 4; } if (G.bt === 130) { boom(b.cx, b.cy, 46); sfx('big'); G.shake = 16; buzz([80, 40, 160]); for (let i = 0; i < 16; i++) G.fx.push({ k: 'orb', x: b.cx, y: b.cy, vx: Math.cos(i / 16 * TAU) * 2.6, vy: Math.sin(i / 16 * TAU) * 2.6, t: 0, l: 60, c: i % 2 ? '#ffd93b' : '#ff5a2e' }); G.boss = null; G.bs = 'won'; G.bt = 0; } }
  else if (G.bs === 'won') { if (G.bt === 50) { P.win = 1; P.vx = 0; Snd.play('win'); } if (G.bt === 190) finish(); }
  else if (G.bs === 'turn') { // 大帝 第2形態
    b.t++; b.fl = G.bt % 10 < 5 ? 3 : 0; b.jit = 1; if (G.bt % 14 === 0) { sfx('zap'); boom(b.x + rnd(b.w), b.y + rnd(b.h), 12, '#ff5a8a'); } if (G.bt === 70) { b.pose = 'rage'; b.phase = 2; G.shake = 14; sfx('big'); telop('ワシは… まだ… おわらんぞォ！！', 'boss', 0, b.D); } if (G.bt > 70) b.f = (b.t >> 2) % 6; if (G.bt === 210) { telop(null); b.jit = 0; b.fl = 0; b.max = 60; G.bs = 'fill'; G.bt = 0; b.ai = BAI.tv(b, A); }
  } else if (G.bs === 'offwait') { b.t++; b.fl = b.t % 24 < 5 ? 3 : 0; b.f = (b.t >> 2) % 6; b.jit = 1; if (G.bt % 20 === 0) boom(b.x + rnd(b.w), b.y + rnd(b.h), 10, '#ff5a8a'); }
  else if (G.bs === 'off') { b.t++; b.jit = 0; b.pose = 'off'; b.fl = 0; if (G.bt === 1) { sfx('off'); G.flash = 20; } if (G.bt === 110) { G.wipe = { t: 0, n: 40, out: 1, cb: G.run.rush ? finish : ending }; } }
}
G.bossDown = () => {
  const b = G.boss; G.wind = 0; G.tubT = 0; b.call = null; G.iceF = 0; G.focus = 0; G.es = []; G.slow = 50; G.stop = 16; G.shake = 12; b.vx = 0; b.stun = 0; Snd.stop(); G.P.hurtT = 0; G.P.inv = 9999; G.bt = 0;
  if (b.id === 'tv' && b.phase === 1) { G.bs = 'turn'; G.slow = 0; G.P.inv = 260; return; }
  if (b.id === 'tv') { G.bs = 'offwait'; b.hands = []; G.offQ = 1; document.body.classList.add('offq'); telop(Input.touch ? 'リモコンの 電源ボタンを おせ！' : 'Enter キーで 電源を 切れ！', 'warn', 0); return; }
  G.bs = 'dead';
};
function powerOff() { if (!G.offQ) return; G.offQ = 0; document.body.classList.remove('offq'); telop(null); G.bs = 'off'; G.bt = 0; G.P.win = 1; buzz([100, 50, 200]); }
function skipTalk() { if (G.bs === 'talk' && G.bt > 14) G.bt = 999; }
/* ---------- クリア ---------- */
function rankOf(r, par) { let s = 100; s -= Math.max(0, r.time / 60 - par) * .45; s -= r.dmg * .9; s -= r.miss * 14; s += clamp((avgRate(r) - 20) * .35, 0, 15); return s >= 88 ? 'S' : s >= 70 ? 'A' : s >= 45 ? 'B' : 'C'; }
const RK = { S: 4, A: 3, B: 2, C: 1 };
function finish() {
  const r = G.run, def = G.L.def; Snd.boost(0); G.gold = 0; if (r.deep) { deepPick(); return; } if (r.rush) { rushNext(); return; }
  const rk = rankOf(r, def.par), sec = Math.round(r.time / 6) / 10, bonus = { S: 60, A: 40, B: 25, C: 15 }[rk], old = SAVE.best[def.id], B = BOSS[def.boss], fresh = B.gives && !SAVE.wp[B.gives];
  SAVE.clear[def.id] = 1; if (B.gives) SAVE.wp[B.gives] = 1; const rec = !old || sec < old; if (rec) SAVE.best[def.id] = sec; if (!SAVE.rank[def.id] || RK[rk] > RK[SAVE.rank[def.id]]) SAVE.rank[def.id] = rk; const av = avgRate(r); SAVE.rate[def.id] = Math.max(SAVE.rate[def.id] || 0, av); const t = SAVE.tapes[def.id] = SAVE.tapes[def.id] || []; for (const n of r.tapes) if (!t.includes(n)) t.push(n); SAVE.screw += r.screw + bonus; persist();
  let gift = null; if (B.gift && SAVE.gift[B.gift] === undefined) { SAVE.gift[B.gift] = 1; gift = B.gift; persist(); } ghostSave(def.id, rec);
  G.st = 'result'; showUI('result', { gift, many: WK.filter(k => SAVE.wp[k]).length > 1, def, rk, sec, rec, bonus, r, av, vo: voice({ def, rk, sec, r }), fresh: fresh ? B.gives : null, boss: B });
}
function ending() { const first = !SAVE.end; Snd.boost(0); G.gold = 0; G.run.time = Math.max(1, G.run.time); const r = G.run, def = LEVELS[5], sec = Math.round(r.time / 6) / 10, rk = rankOf(r, def.par); SAVE.clear.tv = 1; { const rec = !SAVE.best.tv || sec < SAVE.best.tv; if (rec) SAVE.best.tv = sec; ghostSave('tv', rec); } if (!SAVE.rank.tv || RK[rk] > RK[SAVE.rank.tv]) SAVE.rank.tv = rk; const t = SAVE.tapes.tv = SAVE.tapes.tv || []; for (const n of r.tapes) if (!t.includes(n)) t.push(n); SAVE.screw += r.screw + 100; SAVE.end = 1; const av = avgRate(r); SAVE.rate.tv = Math.max(SAVE.rate.tv || 0, av); persist(); G.st = 'ending'; Snd.play('ending'); showUI('ending', { first, rk, sec, av }); }
function startRush(ex) { startLevel(1, { arena: 1, rush: { n: 0, order: ex ? [1, 2, 3, 4, 6, 7, 8, 5] : [1, 2, 3, 4, 5], time: 0, ex } }); banner('特番', 'ボス総出演 60分スペシャル'); }
function rushNext() {
  const R = G.run.rush; R.n++; if (R.n >= R.order.length) { const sec = Math.round(G.run.time / 6) / 10, K = R.ex ? 'rush8' : 'rush', rec = !SAVE[K] || sec < SAVE[K]; if (rec) SAVE[K] = sec; SAVE.screw += R.ex ? 250 : 150; persist(); G.st = 'result'; showUI('rush', { ex: R.ex, sec, rec, miss: G.run.miss }); return; }
  const def = LEVELS[R.order[R.n]]; loadLevel(def, { arena: 1, keep: G.P }); G.wipe = { t: 0, n: 30, in: 1 }; Snd.play(def.song); sfx('on'); updateColors();
}
function retry() { const o = G.opt || {}; if (G.run.deep) { deepEnd(); return; } G.rt *= .5; G.gold = 0; if (G.run.rush) { loadLevel(LEVELS[G.run.rush.order[G.run.rush.n]], { arena: 1 }); } else loadLevel(G.L.def, o); telop(null); G.wipe = { t: 0, n: 30, in: 1 }; Snd.play(G.L.def.song); sfx('on'); updateColors(); if (G.run.miss === 3 && SAVE.opt.diff !== 'easy') toast('むずかしいときは「せってい」で やさしい にできます', 260); }

/* ---------- 1フレーム ---------- */
function step() {
  if (G.shake > 0) G.shake--; if (G.warp > 0) G.warp--; if (G.flash > 0) G.flash--; if (G.wipe) { G.wipe.t++; if (G.wipe.t > G.wipe.n) { const w = G.wipe; G.wipe = null; if (w.cb) { w.cb(); return; } } }
  const c = Input.poll(); if (G.stop > 0) { G.stop--; if (c.jp) Input.tap.j2 = 1; if (c.sp) Input.tap.s2 = 1; if (c.dp) Input.tap.d2 = 1; return; } if (G.rew) { if (++G.rew.t > G.rew.n) G.rew = null; else { camera(); return; } } if (G.slow > 0) { G.slow--; if (G.slow % 3) return; }
  const P = G.P; { const q = !P.dead && !P.win && (!G.bs || G.bs === 'fight') && isStill(P, c); if (q !== G.still) { G.still = q; Snd.hush(q); } } if (!G.still) G.T++; const talk = ['in', 'warn', 'drop', 'talk', 'fill', 'turn', 'offwait', 'off'].includes(G.bs) || P.win; if (!talk && !P.dead && G.bs !== 'won' && G.bs !== 'dead') { G.run.time++; ghostRec(); }
  if (G.still) for (const p of G.pl) p.dx = p.dy = 0; else updatePlats(); if (G.tub !== G.tubT) G.tub += clamp(G.tubT - G.tub, -1.5, 1.5); if (!P.dead) { const lock = talk && G.bs !== 'turn'; P.step(lock ? (G.bs === 'in' && G.bt < 18 ? { r: 1 } : {}) : c); if (!lock) P.fire(c); if (!talk && P.hazard()) P.fall(); else if (!P.g) { G.hist.push([P.cx, P.y + P.h, P.pose(), P.dir]); if (G.hist.length > 80) G.hist.shift(); } else G.hist.length = 0; } else if (++P.dead === 96) { G.wipe = { t: 0, n: 26, out: 1, cb: retry }; }
  if (G.iceF > 0) G.iceF--; const slow = G.still || G.focus > 0 && --G.focus % 4 !== 0; // ジャストよけの間は 敵だけ 1/4 の速さ
  updateShots(); if (!slow) { updateEnemies(); updateES(); } updateTraps(); if (!G.still) updateRise(); updateItems(); updateFX(); updateShow(talk || P.win || G.bs === 'won' || G.bs === 'dead'); bossFlow(slow); camera();
  const s = segAt(P.cx), dk = darkness01(); if (G.run.deep) ruleTip(s); G.dark += (dk - G.dark) * (s.flash ? .5 : s.zap ? .2 : .06); if (s.flash && G.T % 210 === 0) { sfx('thunder'); if (!calm) G.flash = 6; } const vt = viewTheme(); if (vt !== G.vth) { G.vth = vt; if (s.zap || G.boss) { G.zt = 14; sfx('chan'); } } if (G.zt > 0) G.zt--;
}
/* ---------- 描画 ---------- */
let dk;
function render() {
  const g = g2, vw = G.VW, vh = G.VH; let cx = Math.round(G.cam.x), cy = Math.round(G.cam.y); const sh = SAVE.opt.shake && !calm ? G.shake : 0; if (sh > 0) { cx += Math.round(rnd(-sh, sh) * .4); cy += Math.round(rnd(-sh, sh) * .4); }
  g.imageSmoothingEnabled = false; const vt = G.zt > 0 && G.zt > 9 ? G.vth : viewTheme(); drawBG(g, vt, cx, cy, vw, vh, G.T); drawRise(g, cx, cy, false); drawWorld(g, cx, cy, vt); if (G.iceF > 0 && G.L.A) { const p = new Pen(g), A = G.L.A, k = Math.min(1, G.iceF / 30), y = A.y - cy; g.globalAlpha = k; p.r(A.x0 - cx, y, A.x1 - A.x0, 5, '#9fdcf7').r(A.x0 - cx, y, A.x1 - A.x0, 2, '#fff'); for (let i = 0; i < 9; i++) p.poly([[A.x0 + i * 34 - cx, y], [A.x0 + i * 34 + 9 - cx, y], [A.x0 + i * 34 + 4 - cx, y - 5 - i % 3 * 2]], '#d8f4ff'); g.globalAlpha = 1; } drawTraps(g, cx, cy, vt); drawItems(g, cx, cy); drawEnemies(g, cx, cy); if (G.boss) G.boss.draw(g, cx, cy); if (G.focus > 0) slowmo(g, vw, vh); ghostDraw(g, cx, cy); G.P.draw(g, cx, cy); drawShots(g, cx, cy); drawES(g, cx, cy); drawWater(g, cx, cy); drawRise(g, cx, cy, true); if (G.dark > .02) darkness(g, cx, cy); drawFX(g, cx, cy); if (G.rew) rewind(g, cx, cy, vw, vh);
  if (G.zt > 0) { if (!calm) { g.globalAlpha = Math.min(1, G.zt / 9); drawNoise(g, 0, 0, vw, vh, G.T); g.globalAlpha = 1; } } { const i = ZAP.indexOf(vt); if (i >= 0 && vt !== G.L.th) text(g, i + 1 + 'CH', 10, 34, '#7dff8a', 3); }
  if (G.gold > 0) goldFrame(g, vw, vh); if (segAt(G.P.cx).pause && (!G.bs || G.bs === 'fight')) drawStill(g, vw, vh);
  if (G.warp > 0) { g.globalAlpha = G.warp / 14; g.fillStyle = INK; g.fillRect(0, 0, vw, vh); g.globalAlpha = 1; } if (G.flash > 0) { g.globalAlpha = G.flash / 20 * .8; g.fillStyle = '#fff'; g.fillRect(0, 0, vw, vh); g.globalAlpha = 1; }
  hud(g, vw, vh); if (G.T % 8 === 0) lcd(); if (G.wipe) wipe(g, vw, vh);
}
/* ジャストよけ: 走査線と青い色で コマ送り に見せる */
function slowmo(g, vw, vh) { const k = Math.min(1, G.focus / 14); g.globalAlpha = .34 * k; g.fillStyle = '#1b2a78'; g.fillRect(0, 0, vw, vh); g.globalAlpha = .3 * k; g.fillStyle = '#7df4ff'; for (let y = (G.T * 3) % 26; y < vh; y += 26) g.fillRect(0, y, vw, 1); g.globalAlpha = 1; }
/* 落下: ビデオの巻き戻し */
function rewind(g, cx, cy, vw, vh) {
  const R = G.rew, k = R.t / R.n, p = new Pen(g), e = R.l[Math.min(R.l.length - 1, Math.floor(k * R.l.length))]; for (let i = 3; i >= 0; i--) { const q = R.l[clamp(Math.floor(k * R.l.length) - i * 3, 0, R.l.length - 1)]; g.globalAlpha = i ? .22 : 1; drawHero(g, q[0] - cx, q[1] - cy, q[3], q[2], G.P.pal, 0, i ? 'i' : null); } g.globalAlpha = 1;
  if (!calm) for (let i = 0; i < 5; i++) { const y = (hash(i, 3) * vh + R.t * (7 + i * 3)) % vh, h = 3 + i % 3 * 3; g.drawImage(cv, 0, y, vw, h, (i % 2 ? 5 : -5), y, vw, h); g.globalAlpha = .4; p.r(0, y, vw, 1, '#fff'); g.globalAlpha = 1; }
  if ((R.t >> 2) % 2) for (const x of [0, 13]) p.poly([[vw / 2 - 2 + x, vh / 2 - 34], [vw / 2 - 14 + x, vh / 2 - 26], [vw / 2 - 2 + x, vh / 2 - 18]], INK).poly([[vw / 2 - 3 + x, vh / 2 - 32], [vw / 2 - 12 + x, vh / 2 - 26], [vw / 2 - 3 + x, vh / 2 - 20]], '#fff');
}
/* ゴールデンタイム: 画面のふちが電飾になる */
function goldFrame(g, vw, vh) {
  const p = new Pen(g), end = G.gold < 90 && (G.T >> 2) % 2, c = ['#ffd93b', '#ff6a2b', '#fff6e2'], n = G.T >> 3, dot = (x, y, i) => { p.r(x, y, 5, 5, INK).r(x + 1, y + 1, 3, 3, end ? '#6d6880' : c[(i + n) % 3]); }; let i = 0;
  for (let x = 0; x < vw; x += 10) dot(x, 0, i++); for (let y = 10; y < vh; y += 10) dot(vw - 5, y, i++); for (let x = vw - 10; x > 0; x -= 10) dot(x, vh - 5, i++); for (let y = vh - 10; y > 5; y -= 10) dot(0, y, i++);
}
function darkness(g, cx, cy) {
  if (!dk || dk.width !== G.VW || dk.height !== G.VH) dk = mkCanvas(G.VW, G.VH); const d = dk.getContext('2d'), p = new Pen(d); d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, dk.width, dk.height); d.fillStyle = `rgba(10,6,28,${clamp(.9 * G.dark, 0, .95)})`; d.fillRect(0, 0, dk.width, dk.height); d.globalCompositeOperation = 'destination-out';
  const lit = (x, y, r) => { for (const k of [1, .8, .62]) { d.globalAlpha = .45; p.e(x - cx, y - cy, r * k, r * k, '#000'); } d.globalAlpha = 1; }; const P = G.P, f = Math.sin(G.T * .1) * 2; if (!P.dead) lit(P.cx + P.dir * 10, P.cy, 62 + f + P.level() * 8); for (const s of G.ps) lit(s.x + s.w / 2, s.y + s.h / 2, s.k === 's2' ? 46 : 26); for (const e of G.en) if (e.k === 'g') lit(e.x + 8, e.y + 9, 15); for (const s of G.es) if (!(s.delay > 0) && s.w < 40) lit(s.x + s.w / 2, s.y + s.h / 2, 15); for (const i of G.it) if (Math.abs(i.x - cx) < 500) lit(i.x + 5, i.y + 5, 13); for (const b of G.fx) if (b.k === 'ring') lit(b.x, b.y, b.r * 1.6); for (const t of G.traps) if (t.k === 'C') lit(t.x, t.y - 16, 30); g.drawImage(dk, 0, 0);
}
function gauge(g, x, y, n, max, w, c, l, back) { const p = new Pen(g); p.rr(x - 2, y - 2, max * w + 4, 11, INK, 1).r(x, y, max * w, 7, '#3a3550'); for (let i = 0; i < Math.ceil(n); i++) p.r(x + i * w, y, w - 1, 7, c).r(x + i * w, y, w - 1, 2, l); }
function hud(g, vw, vh) {
  const P = G.P, p = new Pen(g), y = 8, w = P.max > 22 ? 3 : 4, low = P.hp <= P.max * .25; p.rr(6, y - 2, 13, 11, INK, 1).r(8, y, 9, 7, low && (G.T >> 3) % 2 ? '#ff4d4d' : '#fff6e2').r(10, y + 2, 2, 3, INK).r(13, y + 2, 2, 3, INK); gauge(g, 21, y, P.hp, P.max, w, low ? '#ff5a3a' : '#2ecb71', low ? '#ffb0a0' : '#a6f7c6'); p.r(21 + P.max * w + 2, y + 1, 2, 5, INK); if (P.spare) p.rr(21 + P.max * w + 7, y - 1, 7, 9, INK, 1).r(21 + P.max * w + 9, y + 1, 3, 5, '#7df4ff');
  if (P.wpn !== 'n') { const C = PAL[P.wpn]; p.rr(6, y + 10, 13, 9, INK, 1).r(8, y + 12, 9, 5, C.M); gauge(g, 21, y + 12, P.en[P.wpn] / 2, 14, 4, C.M, C.L); }
  const s = String(G.run.screw); g.drawImage(FX.screw(0), vw - 20, 3); text(g, s, vw - 24 - textW(s, 2), 5, '#ffd24a', 2); const b = G.boss;
  { // 視聴率
    const gd = G.gold > 0, v = gd ? G.gold / goldMax() * 100 : G.rt, X = vw - 58, Y = 19, hot = v > 75, c = gd ? ['#ffd93b', '#ff6a2b', '#ff5a8a', '#7df4ff'][(G.T >> 2) % 4] : v < 40 ? '#2fb7c4' : hot ? '#ff6a2b' : '#f6bd12'; p.rr(X, Y, 52, 9, INK, 1).r(X + 2, Y + 2, 48, 5, '#3a3550').r(X + 2, Y + 2, 48 * Math.min(1, v / 100), 5, !gd && hot && (G.T >> 3) % 2 ? '#fff' : c).r(X + 2, Y + 2, 48 * Math.min(1, v / 100), 1, '#fff');
    p.rr(X - 13, Y - 1, 12, 10, INK, 1).r(X - 11, Y + 1, 8, 5, c).r(X - 10, Y + 2, 2, 1, '#fff'); const q = gd ? 'x2' : Math.floor(G.rt) + '%'; text(g, q, X - 17 - textW(q, 2), Y, gd ? '#ffd93b' : '#fff', 2);
  }
  if (b && ['fill', 'fight', 'turn', 'dead', 'offwait'].includes(G.bs)) { const k = Math.min(3, Math.floor((vw - 60) / b.max)), W = b.max * k, x = Math.round(vw / 2 - W / 2), yy = vw >= 380 ? 8 : vh - 13; let c = '#ff6a2b', l = '#ffd0a0'; if (b.id === 'tv' && b.phase === 1 && b.chn) { c = WPN[b.chn].c; l = '#fff'; } if (b.phase === 2) { c = '#ff3b6b'; l = '#ffc0d0'; } if (b.mad) { c = (G.T >> 3) % 3 ? '#ff3b3b' : '#ff9d3b'; } gauge(g, x, yy, b.hp, b.max, k, c, l); }
  if (!G.run.deep && (G.run.rush || SAVE.clear[G.L.def.id])) { const t = G.run.time / 60, q = Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'); text(g, q, vw - 7 - textW(q, 2), 32, '#fff', 2); } if (G.run.deep) { const q = 'NO.' + G.run.deep.n; text(g, q, vw - 7 - textW(q, 2), 32, '#7df4ff', 2); }
}
let lcdS = ''; function lcd() { // リモコンの液晶
  const P = G.P, w = P.wpn, t = Math.floor(G.run.time / 60), s = (G.gold > 0 ? 'ゴールデンタイム|無敵！ 全弾 特大！' : w === 'n' ? 'リモショット|視聴率 ' + Math.floor(G.rt) + '%' : WPN[w].n + '|' + '■'.repeat(Math.ceil(P.en[w] / 4)) + '□'.repeat(7 - Math.ceil(P.en[w] / 4))) + '|' + Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); if (s === lcdS) return; lcdS = s; const a = s.split('|'), L = document.querySelectorAll('#lcd span'); L[0].textContent = a[0]; L[1].textContent = a[1] || ''; L[2].textContent = a[2];
}
function wipe(g, vw, vh) { // ブラウン管のように消える・つく
  const w = G.wipe, k = clamp(w.t / w.n, 0, 1), q = w.in ? 1 - k : k, p = new Pen(g); if (q <= 0) return; const a = clamp(q / .6, 0, 1), h = Math.round(vh * (1 - a * a) / 2), b = clamp((q - .6) / .4, 0, 1); p.r(0, 0, vw, vh / 2 - h, '#000').r(0, vh / 2 + h, vw, vh / 2 - h + 1, '#000'); if (a > .5) { const W = vw * (1 - b); p.r(0, vh / 2 - 2, vw, 4, '#000').r((vw - W) / 2, vh / 2 - 1, W, 2, '#fff'); }
}
/* ---------- タイトル画面の絵 ---------- */
function renderTitle() {
  const g = g2, vw = G.VW, vh = G.VH, T = G.T, p = new Pen(g); g.imageSmoothingEnabled = false; const B = ['#ece7da', '#f2c230', '#2fb7c4', '#35b35c', '#c64aa6', '#e4442f', '#3558c4'], hz = Math.round(vh * .7);
  B.forEach((c, i) => { const a = Math.round(vw * i / 7), b = Math.round(vw * (i + 1) / 7); p.r(a, 0, b - a, hz, c); }); // カラーバー
  const s = vw > vh * 1.15 ? .74 : .5, tx = Math.round(vw * s), sc = vh > 330 ? 2 : Math.max(1, Math.round(vh / 170)); // 大帝
  const im = bossSprite('tv', ['ice', 'fire', 'wind', 'elec'][Math.floor(T / 100) % 4], 0), W = im.width * sc, H = im.height * sc, bob = Math.round(Math.sin(T * .03) * 3); g.globalAlpha = .2; g.drawImage(tinted(im, INK, 1), Math.round(tx - W / 2) + 5 * sc, hz - H + 10 + bob + 4 * sc, W, H); g.globalAlpha = 1; g.drawImage(im, Math.round(tx - W / 2), hz - H + 10 + bob, W, H);
  p.r(0, hz, vw, vh - hz, '#8f3b2e').r(0, hz, vw, 6, '#d9825a').r(0, hz, vw, 2, '#f3b083').r(0, hz + 6, vw, 2, '#4c2026'); for (let y = hz + 12; y < vh; y += 6) for (let x = (y / 6 % 2) * 5; x < vw; x += 10) p.r(x, y, 4, 3, '#7a3027'); // ソファ
  for (let x = tx % 74 - 74; x < vw; x += 74) p.e(x, hz + 34, 5, 4, '#4c2026').r(x - 2, hz + 31, 3, 1, '#d9825a');
  const hx = Math.round(vw * (s === .5 ? .24 : .5)), P = T % 240; const pose = P < 150 ? (T % 60 < 30 ? 'idle0' : 'idle1') : 'win'; const hs = heroSprite(pose, 'n', P > 90 && P < 118, SAVE.skin === 'gold'), hk = Math.max(1, sc); p.e(hx, hz + 4, 13 * hk, 2 * hk, '#4c2026'); g.drawImage(hs, hx - HX * hk, hz + 4 - 38 * hk, hs.width * hk, hs.height * hk);
  if (P > 90 && P < 118) { const f = FX.shot2('n', (T >> 2) % 2), x = hx + 14 * hk + (P - 92) * 5; if (P < 104) g.drawImage(f, x, hz + 4 - 24 * hk, f.width * hk * .7, f.height * hk * .7); }
  [[.08, 'k'], [.88, 'b'], [.7, 'p']].forEach(([a, k], i) => { if (s !== .5 && a > .6) return; const q = k === 'k' ? ES.cooker((T >> 6) % 2) : k === 'b' ? ES.battery((T >> 3) % 4) : ES.plug((T >> 5) % 2); put(g, q, vw * a + (i === 1 ? Math.sin(T * .02) * 8 : 0), hz + 5, true); });
}
/* ---------- ループ ---------- */
let last = 0, acc = 0;
function frame(t) {
  requestAnimationFrame(frame); let d = Math.min(100, t - last); last = t; acc += d; if (document.hidden) { acc = 0; return; } let n = 0;
  while (acc >= 1000 / 60 - .5 && n < 4) { acc -= 1000 / 60; n++; if (G.st === 'play') step(); else G.T++; } if (acc > 60) acc = 0; if (!n) return;
  if (G.st === 'title') renderTitle(); else if (G.L && (G.st === 'play' || G.st === 'pause')) render();
}
function layout() {
  const tv = document.getElementById('tv'), app = document.getElementById('app'), w = innerWidth, h = innerHeight, play = G.st === 'play' || G.st === 'pause' || G.st === 'result'; const port = h > w * 1.05, touch = Input.touch; document.body.classList.toggle('port', port); document.body.classList.toggle('land', !port); document.body.classList.toggle('touch', touch); document.body.classList.toggle('tc', touch);
  const cs = getComputedStyle(app), ix = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight), iy = parseFloat(cs.paddingTop); let bw = w, bh = h;
  if (play && port && touch) { bw = w - ix; const r = tv.getBoundingClientRect(); const maxH = Math.max(150, h - iy - 312); G.VW = 256; G.VH = clamp(Math.round(256 * maxH / bw), 208, 272); const k = Math.min(bw / G.VW, maxH / G.VH); if (bw / k > 256) G.VW = Math.min(400, Math.round(bw / k)); bh = Math.round(G.VH * k); bw = Math.round(G.VW * k); }
  else if (play) { G.VH = 208; G.VW = clamp(Math.round(208 * w / h), 256, 448); const k = Math.min(w / G.VW, h / G.VH); bw = Math.floor(G.VW * k); bh = Math.floor(G.VH * k); }
  else { const k = Math.max(w / 480, Math.min(w / 256, h / 208)); G.VW = Math.ceil(w / k); G.VH = Math.ceil(h / k); }
  cv.width = G.VW; cv.height = G.VH; cv.style.width = bw + 'px'; cv.style.height = bh + 'px'; tv.style.height = play && port && touch ? bh + 'px' : ''; if (G.L && G.P && play) { camera(true); if (G.st !== 'play') render(); }
}
function togglePause() { if (G.st === 'play' && !G.wipe && !G.P.dead) { G.st = 'pause'; sfx('back'); showUI('pause'); } else if (G.st === 'pause') { sfx('ui'); G.st = 'play'; showUI(null); } }
document.addEventListener('visibilitychange', () => { if (document.hidden && G.st === 'play' && !G.wipe) togglePause(); });
