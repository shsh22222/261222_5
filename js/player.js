'use strict';
/* ============================================================
   player.js  主人公リモの操作・武器・弾
   ============================================================ */
const PH = { G: .27, RUN: 1.75, DASH: 3.25, JV: -5.35, MAXF: 5.6 };
const DIFF = { easy: { n: 'やさしい', d: .5, pit: 2 }, normal: { n: 'ふつう', d: 1, pit: 4 }, hard: { n: 'むずかしい', d: 1.5, pit: 99 } };

class Player {
  constructor(x, y) {
    Object.assign(this, { x: x - 6, y: y - 22, w: 12, h: 22, vx: 0, vy: 0, dir: 1, g: true, co: 0, jb: 0, db: 0, dashT: 0, low: false, dj: false, air: 0, wj: 0, wall: 0, slide: false, jmp: false, inv: 0, hurtT: 0, ch: 0, shT: 0, t: 0, jw: 0, gi: 0, jc: 0, dbl: 0, lastD: -99, ride: null, run: 0, lift: 0, sx: x - 6, sy: y - 22, gt: 0, dead: 0, wpn: 'n', stop: 0, win: 0, rw: 0, wet: false });
    this.max = 16 + 4 * UP('hp') + 6 * PK('hp'); this.hp = this.max; this.en = { ice: 28, fire: 28, wind: 28, elec: 28 }; this.spare = UP('spare') > 0 ? 1 : 0;
  }
  get cx() { return this.x + this.w / 2; } get cy() { return this.y + this.h / 2; }
  canStand() { const y0 = Math.floor((this.y - 10) / TS), y1 = Math.floor(this.y / TS), a = Math.floor(this.x / TS), b = Math.floor((this.x + this.w - .01) / TS); for (let y = y0; y <= y1; y++) for (let x = a; x <= b; x++) if (solid(x, y)) return false; return true; }
  crouch() { if (!this.low) { this.low = true; this.h = 12; this.y += 10; } }
  stand() { if (!this.low) return true; if (!this.canStand()) return false; this.low = false; this.h = 22; this.y -= 10; return true; }
  zone() { return tile(Math.floor(this.cx / TS), Math.floor((this.y + this.h - 4) / TS)); }
  /* 移動だけの1フレーム。c = {l,r,j,jp,d,dp} */
  step(c) {
    G.rw = this.rw; G.body = this; const wy = waterY(segAt(this.cx)), wt = wy !== null && this.cy > wy; if (wt !== this.wet && !G.sim) { sfx('splash'); fxDust(this.cx, wy === null ? this.cy : wy, 0, 6, '#dff8ff'); } this.wet = wt;
    this.t++; if (this.inv > 0) this.inv--; if (this.jw > 0) this.jw--; if (this.gi > 0) this.gi--; const sp = 1 + .12 * PK('fast'); if (this.shT > 0) this.shT--;
    if (this.hurtT > 0) { this.hurtT--; c = {}; }
    let mx = (c.r ? 1 : 0) - (c.l ? 1 : 0); const fx = Math.floor(this.cx / TS), fy = Math.floor((this.y + this.h + 2) / TS), zp = segAt(this.cx).zap ? zapNow() : ''; let ft = this.g ? tile(fx, fy) : '.'; if (ft === '#' && (zp === 'ice' || G.iceF > 0)) ft = 'i';
    let ext = 0; if (this.g && !this.ride) { if (ft === '<') ext = -1; else if (ft === '>') ext = 1; }
    const z = this.zone(); if (z === 'l') ext -= this.g ? .55 : .95; else if (z === 'r') ext += this.g ? .55 : 1.05; ext += G.wind * (this.g ? .7 : 1); if (zp === 'wind') ext += this.g ? .5 : .8;
    if (c.jp) this.jb = 8; else if (this.jb > 0) this.jb--; if (c.dp) this.db = 7; else if (this.db > 0) this.db--;
    if (this.wj > 0) this.wj--;
    // ダッシュ
    if (this.db > 0 && !this.hurtT && this.dashT <= 0) {
      if (this.g) { this.db = 0; this.dashT = 23; this.jw = (this.t - this.lastD > 40 ? 11 : 4) + 7 * PK('just'); this.lastD = this.t; this.aird = false; if (mx) this.dir = mx; this.crouch(); sfx('dash'); fxDust(this.cx - this.dir * 6, this.y + this.h, -this.dir, 5); }
      else if (UP('air') && !this.air && !this.wall) { this.db = 0; this.air = 1; this.dashT = 14; this.jw = 10 + 7 * PK('just'); this.aird = true; if (mx) this.dir = mx; this.vy = 0; this.dj = true; sfx('dash'); }
    }
    if (this.dashT > 0) {
      this.dashT--; if (mx && mx !== this.dir) { if (this.low && !this.canStand()) this.dir = mx; else this.dashT = 0; }
      this.vx = this.dir * PH.DASH * sp; if (!this.aird && !this.g) { this.dashT = 0; this.dj = true; }
      if (!G.sim && this.t % 3 === 0) fxGhost(this);
      if (this.dashT <= 0 && this.low && !this.stand()) this.dashT = 1;
    } else if (this.low && !this.stand()) { if (mx) this.dir = mx; this.vx = this.dir * 1.8; }
    // 横移動
    if (this.dashT <= 0 && !this.low) {
      const max = (this.dj && !this.g ? 3.05 : PH.RUN) * sp;
      if (this.wj > 0) { /* 壁キック直後は操作を受け付けない */ }
      else if (mx) { if (!this.hurtT) this.dir = mx; const a = this.g ? (ft === 'i' ? .075 : .4) : .3; if (sgn(this.vx) === mx && Math.abs(this.vx) > max) this.vx = this.g && ft === 'i' ? this.vx * .97 : mx * Math.max(max, Math.abs(this.vx) - .3); /* 上限より速いときは 加速せず 減速だけ */ else { this.vx += mx * a; if (sgn(this.vx) === mx) this.vx = mx * Math.min(max, Math.abs(this.vx)); } }
      else if (this.g) this.vx *= ft === 'i' ? .975 : .5; else this.vx *= this.dj ? .94 : .82;
      if (Math.abs(this.vx) < .05) this.vx = 0;
    }
    // 壁
    let nw = 0; if (!this.g && !this.low) { const y0 = Math.floor((this.y + 3) / TS), y1 = Math.floor((this.y + this.h - 3) / TS); for (let y = y0; y <= y1; y++) { if (solid(Math.floor((this.x + this.w + 3) / TS), y)) nw = 1; if (solid(Math.floor((this.x - 3) / TS), y)) nw = nw && this.dir < 0 ? -1 : nw || -1; } }
    this.wall = nw; this.slide = !!nw && mx === nw && this.vy > 0 && !this.hurtT;
    // ジャンプ
    if (this.g) { this.co = 7; this.air = 0; this.lift = 0; this.dbl = PK('dj'); } else if (this.co > 0) this.co--;
    if (this.jb > 0 && !this.hurtT) {
      if (this.co > 0) { if (this.stand()) { const d = this.dashT > 0 && !this.aird; this.jb = this.co = 0; this.vy = wt ? -3.7 : PH.JV; this.jmp = true; this.flip(); this.g = false; this.ride = null; this.dj = d; this.dashT = 0; if (d) this.vx = this.dir * 3.05 * sp; sfx('jump'); fxDust(this.cx, this.y + this.h, 0, 3); } }
      else if (wt) { if (this.stand()) { this.jb = 0; this.dashT = 0; this.jmp = true; this.air = 0; const top = this.cy - wy < 16; this.vy = top ? PH.JV : -2.7; sfx(top ? 'splash' : 'swim'); fxDust(this.cx, this.y + this.h, 0, 4, '#dff8ff'); } } // 湯の中は 何度でも泳げる
      else if (nw) { this.jb = 0; this.vy = -5.05; this.jmp = true; this.flip(); this.dj = !!c.d; this.vx = -nw * (c.d ? 3.05 : 2); this.wj = c.d ? 8 : 6; this.dir = -nw; this.air = 0; sfx('wall'); fxDust(this.x + (nw > 0 ? this.w : 0), this.y + this.h - 4, -nw, 4); }
      else if (this.dbl > 0 && this.stand()) { this.dbl--; this.jb = 0; this.vy = -4.9; this.jmp = true; this.flip(); this.dashT = 0; sfx('jump'); fxRing(this.cx, this.y + this.h, '#fff', 12); }
    }
    if (this.jmp && !c.j && this.vy < -1.9) { this.vy = -1.9; this.jmp = false; } if (this.vy >= 0) this.jmp = false;
    // 重力
    if (this.dashT > 0 && this.aird) this.vy = 0;
    else if (z === 'u') { this.vy = Math.max(this.vy - .2, Math.min(this.vy, -2.7)); this.air = 0; if (this.vy > 0) this.vy *= .85; }
    else if (wt) { this.vy = this.vy > 1.9 ? this.vy * .86 : Math.min(this.vy + .09, 1.9); }
    else { this.vy = Math.min(this.vy + PH.G, PH.MAXF); if (this.slide) this.vy = Math.min(this.vy, 1.25); }
    if (this.ride) moveX(this, this.ride.dx);
    const hx = moveX(this, this.vx + ext); if (hx && !ext) { if (this.dashT > 0 && !this.low) this.dashT = 0; if (sgn(this.vx) === hx) this.vx = 0; }
    const was = this.g, fv = this.vy, r = moveY(this, this.vy, true);
    if (r > 0) { this.g = true; this.vy = 0; this.dj = false; if (!was && fv > 3) { sfx('land'); fxDust(this.cx, this.y + this.h, 0, 4); } if (this.ride && this.ride.land) this.ride.land(); }
    else { this.g = false; if (r < 0) this.vy = 0; }
    { const top = segAt(this.cx).y * TS - 30; if (this.y < top) { this.y = top; if (this.vy < 0) this.vy = 0; } } // 天井のない縦穴でも 画面の外へは登れない
    // トーストばね
    if (this.vy >= 0) { const tx = Math.floor(this.cx / TS), ty = Math.floor((this.y + this.h - 1) / TS); if (tile(tx, ty) === 'S') { this.stand(); this.dashT = 0; this.vy = -8.3; this.g = false; this.jmp = false; this.co = 0; this.dj = false; G.springT = { t: G.T, tx }; sfx('spring'); } }
    // 安全な足場を記録
    if (this.g && !this.ride && !this.low) { const y = Math.floor((this.y + this.h + 1) / TS), a = Math.floor((this.x - 5) / TS), b = Math.floor((this.x + this.w + 5) / TS), ok = q => { const k = tile(q, y); return (k === '#' || k === 'i') && !'^~'.includes(tile(q, y - 1)); }; if (ok(a) && ok(b)) { if (++this.gt > 6) { this.sx = this.x; this.sy = this.y; } } else this.gt = 0; } else this.gt = 0;
    // 走りアニメ
    if (this.g && Math.abs(this.vx) > .3) this.run += Math.abs(this.vx) * .115; else this.run = 0;
  }
  /* 紅白の入れかえ。紅白ブロックのある番組だけ */
  flip() { if (!G.L.rwb) return; G.rw = this.rw = this.rw ? 0 : 1; if (!G.sim) { sfx('flip'); G.fx.push({ k: 'ring', x: this.cx, y: this.cy, c: this.rw ? '#fff' : '#ff4a64', r: 34, t: 0, l: 12 }); } }
  /* トゲ・ようがん・落下 */
  hazard() {
    const x0 = Math.floor((this.x + 2) / TS), x1 = Math.floor((this.x + this.w - 2) / TS), y0 = Math.floor((this.y + 2) / TS), y1 = Math.floor((this.y + this.h - 1) / TS);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const c = tile(x, y); if (c === '^' && this.y + this.h > y * TS + 6 || c === 'v' && this.y < y * TS + 9 || c === '~' && this.y + this.h > y * TS + 7 || c === '%') return c; }
    const s = segAt(this.cx); if (this.y > (s.y + s.h) * TS + 20) return 'pit'; return chaseHit(this);
  }
  pose() {
    if (this.win) return 'win'; if (this.hurtT > 0) return 'hurt'; if (this.low) return 'slide'; if (this.slide) return 'wall';
    if (!this.g) return this.vy < 0 ? 'jump' : 'fall'; if (this.run > 0) return 'run' + (Math.floor(this.run) % 8); return this.t % 190 < 7 ? 'blink' : (this.t % 60 < 30 ? 'idle0' : 'idle1');
  }
  get pal() { return this.wpn === 'n' ? 'n' : this.wpn; }
  draw(g, cx, cy) {
    if (this.dead || G.rew || (this.inv > 0 && G.gold <= 0 && this.hurtT <= 0 && (this.t >> 1) % 2)) return;
    const x = this.cx - cx, y = this.y + this.h - cy, gold = SAVE.skin === 'gold' || G.gold > 90 || G.gold > 0 && (this.t >> 2) % 2; let m = null; const lv = this.level(); if (lv === 2 && (this.t >> 2) % 5 === 0) m = 'w';
    drawHero(g, x, y, this.slide ? -this.wall : this.dir, this.pose(), this.pal, this.shT > 0 && !this.low && !this.win && this.hurtT <= 0, m, gold);
    if (G.boss && G.boss.call) { const p = new Pen(g), r = !G.rw; p.r(x - 1, y - 40, 2, 11, INK).rr(x, y - 41, 13, 9, INK, 1).r(x + 1, y - 40, 11, 7, r ? '#ee2c48' : '#fffaf0'); } // いまの色の旗
    if (lv && this.wpn === 'n' && !this.win) { const p = new Pen(g), n = lv === 2 ? 5 : 3; for (let i = 0; i < n; i++) { const a = this.t * .16 + i * TAU / n, r = 15 - (this.t * .6 + i * 5) % 9; p.r(x + Math.cos(a) * r, y - 13 + Math.sin(a) * r, lv, lv, lv === 2 ? (i % 2 ? '#fff' : '#7df4ff') : '#ffb072'); } }
  }
  /* ---------- 攻撃 ---------- */
  get full() { return (UP('charge') ? 36 : 55) * (PK('rec') ? .6 : 1) | 0; }
  level() { return this.jc > 0 ? 2 : this.ch >= this.full ? 2 : this.ch >= this.full * .45 ? 1 : 0; }
  fire(c) {
    if (this.hurtT > 0 || this.win) return; if (!G.still) for (const k of WK) if (this.en[k] < 28 && this.t % 75 === 0) this.en[k]++;
    const auto = SAVE.opt.auto, n = this.wpn === 'n'; if (this.jc > 0) this.jc--; if (G.still) { /* 時間が止まっている間は たまらない */ } else if (auto || c.s) { this.ch++; if (this.ch === this.full && this.wpn === 'n') sfx('full'); } else if (!c.sr) this.ch = 0;
    if (c.sp) { if (this.wpn !== 'n') { if (this.special()) { this.ch = 0; return; } } this.shoot(auto || this.jc > 0 ? this.level() : 0); this.held = 1; }
    else if (c.s && n && G.gold > 0 && this.held > 0 && this.held % 12 === 0) this.shoot(2);
    else if (c.s && n && auto && this.held > 0 && this.held % (9 - 2 * PK('rapid')) === 0) this.shoot(0); // 押しっぱなしで連射
    else if (c.sr && this.level() > 0 && this.wpn === 'n' && this.held > 10) this.shoot(this.level());
    this.held = c.s ? (this.held || 0) + 1 : 0;
  }
  muzzle() { const d = this.slide ? -this.wall : this.dir; return [this.cx + d * 12, this.low ? this.y + 5 : this.y + 10, d]; }
  shoot(lv) {
    const au = G.gold > 0, dm = PK('dmg'); if (au) lv = 2; if (lv === 0 && G.ps.filter(s => s.k === 's0' && !s.sub).length >= 4 + 2 * PK('rapid') || au && G.ps.filter(s => s.k === 's2').length >= 3) return; const [x, y, d] = this.muzzle(); this.ch = 0; this.jc = 0; this.shT = 16;
    const add = (o, dd = d, vy = 0) => G.ps.push(Object.assign({}, o, { x: x - o.w / 2, y: y - o.h / 2, vx: o.vx * dd, vy, d: dd, t: 0, life: 70, hit: new Set(), pal: this.pal })), s0 = { k: 's0', w: 10, h: 8, vx: 5.6, dmg: 1 + dm, sub: 1 };
    add([{ k: 's0', w: 10, h: 8, vx: 5.6, dmg: 1 + dm }, { k: 's1', w: 16, h: 14, vx: 6, dmg: 2 + dm }, { k: 's2', w: 26, h: 24, vx: 6.4, dmg: 4 + dm * 2, pierce: 1, au }][lv]); if (lv < 2 && PK('multi')) { add(s0, d, -1.5); add(s0, d, 1.5); } if (PK('back')) add(s0, -d); sfx('shot' + (lv || '')); if (lv === 2) { G.shake = Math.max(G.shake, 3); fxRing(x, y, PAL[this.pal].M); buzz(12); }
  }
  special() {
    const w = this.wpn, W = WPN[w], cost = Math.max(1, Math.ceil((W.cost - UP('eco')) / (PK('free') ? 2 : 1))); if (this.en[w] < cost) { sfx('no'); return false; }
    const [x, y, d] = this.muzzle(), n = G.ps.filter(s => s.k === w).length; if (w === 'elec' ? this.zapT > this.t : n >= (w === 'wind' ? 2 : 3)) return true;
    this.en[w] -= cost; this.shT = 18; const S = o => G.ps.push(Object.assign({ x: x - o.w / 2, y: y - o.h / 2, vy: 0, d, t: 0, life: 90, hit: new Set(), k: w }, o));
    if (w === 'ice') { S({ w: 18, h: 12, vx: 5 * d, dmg: 2 }); sfx('ice'); }
    else if (w === 'fire') { S({ w: 12, h: 12, vx: 3.1 * d + this.vx * .3, vy: -3.3, dmg: 3 }); sfx('throw'); }
    else if (w === 'wind') { S({ w: 24, h: 26, vx: 2.5 * d, vy: -.35, dmg: 1, multi: 1, pierce: 1, life: 64 }); sfx('wind'); if (!this.g && !this.lift) { this.vy = -4.6; this.lift = 1; this.jmp = false; fxDust(this.cx, this.y + this.h, 0, 8, '#c8ffd8'); } }
    else {
      this.zapT = this.t + 16; sfx('zap'); let px = x, py = y, prev = [], seed = this.t; const T = G.boss && G.bs === 'fight' ? [...G.en, G.boss, ...(G.boss.hands || [])] : G.en;
      for (let k = 0; k < 4; k++) { let b = null, bd = k ? 95 : 130; for (const e of T) { if (e.dead || prev.includes(e) || e.k === 'hand') continue; const ex = e.x + e.w / 2, ey = e.y + e.h / 2, q = Math.hypot(ex - px, ey - py); if (q < bd && (k || (ex - this.cx) * d > -12)) { bd = q; b = e; } } if (!b) break; const ex = b.x + b.w / 2, ey = b.y + b.h / 2; G.fx.push({ k: 'bolt', x: px, y: py, x1: ex, y1: ey, t: 0, l: 12, c: '#ffe04a', seed: seed + k }); prev.push(b); hurtFoe(b, 2, { k: 'elec', d, x: ex, y: ey, w: 0, h: 0 }); px = ex; py = ey; }
      if (!prev.length) { G.fx.push({ k: 'bolt', x, y, x1: x + d * 70, y1: y + rnd(-14, 14), t: 0, l: 10, c: '#ffe04a', seed }); }
    }
    return true;
  }
  /* 攻撃が当たる直前のダッシュ: 無傷・敵だけスロー・次の一発が特大 */
  just() {
    this.jw = 0; this.gi = 40; this.jc = 130; G.focus = 54; G.run.just++; G.stop = 4; sfx('just'); buzz(18); rate(16); fxRing(this.cx, this.cy, '#7df4ff', 40); fxRing(this.cx, this.cy, '#fff', 26); G.fx.push({ k: 'txt', s: 'JUST!', x: this.cx, y: this.y - 14, c: '#7df4ff', t: 0, l: 50, z: 2 }); if (PK('just')) this.hp = Math.min(this.max, this.hp + 1);
  }
  /* 当たらなかったときは false を返す(弾は消えない) */
  hurt(d, sx) {
    if (this.dead || this.win || G.bs === 'dead' || G.god) return; if (G.gold > 0) return; if (this.gi > 0) return false; if (this.inv > 0) return; if (this.jw > 0) { this.just(); return false; }
    if (G.run.deep) d += Math.floor((G.run.deep.n - 1) / 4); d = Math.max(1, Math.round(d * DIFF[SAVE.opt.diff].d)); this.hp -= d; rate(-30); G.run.dmg += d; this.hurtT = 18; this.inv = 80; this.dashT = 0; if (this.low) this.stand(); this.vx = sx === undefined ? -this.dir * 1.3 : (this.cx < sx ? -1.3 : 1.3); this.vy = -2; this.g = false; this.jmp = false; G.stop = 5; G.shake = 7; sfx('hurt'); buzz(40);
    for (let i = 0; i < 6; i++) G.fx.push({ k: 'p', x: this.cx, y: this.cy, vx: rnd(-2, 2), vy: rnd(-3, 0), g: .15, s: 2, c: pick(['#ffd93b', '#fff', '#7df4ff']), t: 0, l: 24 }); if (this.hp <= 0) this.die();
  }
  fall() { // トゲ・穴・ようがん: ダメージを受けて直前の足場にもどる
    if (this.dead || this.win) return; const p = DIFF[SAVE.opt.diff].pit; if (!G.god) this.hp -= p; G.run.dmg += p; rate(-25); sfx('hurt'); buzz(50); G.shake = 8; boom(this.cx, Math.min(this.cy, G.cam.y + G.VH - 8), 12, '#ffd93b');
    if (this.hp <= 0) { this.die(); return; } const H = (G.hist || []).slice().reverse(); H.push([this.sx + 6, this.sy + 22, 'fall', this.dir]); G.rew = { l: H, t: 0, n: 22 }; sfx('rew'); G.hist = []; riseBack(); if (this.low) { this.low = false; this.h = 22; } this.x = this.sx; this.y = this.sy; this.vx = this.vy = 0; this.g = true; this.ride = null; this.inv = 100; this.dashT = 0; this.dj = false;
  }
  die() {
    if (this.spare > 0) { this.spare--;  this.hp = Math.ceil(this.max / 2); this.inv = 140; sfx('get'); toast(G.run.deep ? '再放送で 復活！' : '予備の単3電池で 復活！'); riseBack(); fxRing(this.cx, this.cy, '#7dffb0'); if (this.hazard()) { this.x = this.sx; this.y = this.sy; this.vy = 0; } return; }
    this.hp = 0; this.dead = 1; G.run.miss++; G.gold = 0; G.combo = 0; Snd.boost(0); Snd.stop(); sfx('die'); buzz([60, 40, 120]); G.stop = 14; const n = 12; for (const r of [1.3, 2.4]) for (let i = 0; i < n; i++) G.fx.push({ k: 'orb', x: this.cx, y: this.cy, vx: Math.cos(i / n * TAU) * r, vy: Math.sin(i / n * TAU) * r, t: 0, l: 80, c: i % 2 ? '#ff6a2b' : '#7df4ff' });
  }
}

/* ---------- 自分の弾 ---------- */
function updateShots() {
  for (const s of G.ps) {
    s.t++; s.life--; if (s.k === 'fire') { s.vy += .19; } if (s.k === 'wind') s.vy = -.35 + Math.sin(s.t * .2) * .8;
    if (PK('home') && (s.k === 's0' || s.k === 's1')) { let b = null, bd = 110; for (const e of G.boss && G.bs === 'fight' ? [...G.en, G.boss] : G.en) { const dx = (e.x + e.w / 2 - s.x) * s.d, dy = Math.abs(e.y + e.h / 2 - s.y); if (dx > 0 && dx < bd && dy < 70 && !e.dead) { bd = dx; b = e; } } if (b) s.vy = clamp(s.vy + clamp(b.y + b.h / 2 - s.y - s.h / 2, -1, 1) * .34, -3, 3); }
    s.x += s.vx; s.y += s.vy; const cx = s.x + s.w / 2, cy = s.y + s.h / 2, tx = Math.floor((cx + s.d * (s.k === 's2' ? 4 : s.w / 2)) / TS), ty = Math.floor(cy / TS), c = tile(tx, ty);
    if (solid(tx, ty)) {
      if (c === '*' || (c === 'I' && (s.k === 's2' || s.k === 'fire'))) { breakTile(tx, ty, s); if (!s.pierce) { if (s.k === 'fire') blast(s); s.dead = 1; } }
      else if (c === 'I' && s.k === 's1') { breakTile(tx, ty, s); s.dead = 1; }
      else if (s.k === 'fire') { blast(s); s.dead = 1; } else if (s.k !== 'wind') { s.dead = 1; spark(cx, cy, s.pal ? PAL[s.pal].L : '#bfeaff'); if (c === 'I') sfx('ting'); }
    }
    if (cx < G.cam.x - 12 || cx > G.cam.x + G.VW + 12 || cy > G.cam.y + G.VH + 20 || s.life <= 0) s.dead = 1; if (s.dead) continue;
    const T = G.boss && G.bs === 'fight' ? [...G.en, G.boss] : G.en;
    for (const e of T) {
      if (e.dead || e.ghosted || !hitBox(s, e.hb ? e.hb() : e)) continue; if (s.multi ? s.t % 12 !== 1 && s.hit.has(e) : s.hit.has(e)) continue; s.hit.add(e);
      const r = hurtFoe(e, s.dmg, s); if (r === 'block') { if (!s.pierce || s.k === 's2') { s.dead = 1; if (s.k === 'fire') blast(s); else s.k !== 'wind' && G.fx.push({ k: 'p', x: cx, y: cy, vx: -s.vx * .5, vy: -3, g: .2, s: 3, c: '#fff', t: 0, l: 20 }); break; } }
      else if (s.k === 'fire') { blast(s); s.dead = 1; break; } else if (!s.pierce || (s.k === 's2' && !e.dead)) { if (s.k === 's2' && PK('movie')) blast(s); s.dead = 1; spark(cx, cy, '#fff'); break; }
    }
    if (!s.dead) for (const q of G.es) if (q.hp && !q.dead && hitBox(s, q)) { q.dead = 1; spark(q.x + q.w / 2, q.y + q.h / 2, '#bfeaff'); sfx('hit'); if (!s.pierce) { s.dead = 1; break; } }
  }
  G.ps = G.ps.filter(s => !s.dead);
}
function blast(s) { const x = s.x + s.w / 2, y = s.y + s.h / 2, a = { x: x - 22, y: y - 22, w: 44, h: 44 }; boom(x, y, 14, '#ff8a2e'); sfx('fire'); const T = G.boss && G.bs === 'fight' ? [...G.en, G.boss] : G.en; for (const e of T) if (!e.dead && !s.hit.has(e) && hitBox(a, e.hb ? e.hb() : e)) { s.hit.add(e); hurtFoe(e, s.dmg, s); } for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const tx = Math.floor(x / TS) + i, ty = Math.floor(y / TS) + j, c = tile(tx, ty); if (c === 'I' || c === '*') breakTile(tx, ty, s); } }
function breakTile(tx, ty, s) {
  const c = tile(tx, ty); setTile(tx, ty, '.'); sfx('break'); const x = tx * TS + 8, y = ty * TS + 8, cs = c === 'I' ? ['#bfeaff', '#fff', '#5fb4ea'] : ['#d79a50', '#8a5a2c', '#f5c987'];
  for (let i = 0; i < 9; i++) G.fx.push({ k: 'p', x: x + rnd(-6, 6), y: y + rnd(-6, 6), vx: rnd(-2, 2) + (s ? s.d : 0), vy: rnd(-3.4, 0), g: .2, s: rndi(2, 4), c: pick(cs), t: 0, l: 34 }); if (c === '*' && hash(tx, ty) < .6) drop('o', x, y);
}
function drawShots(g, cx, cy) {
  for (const s of G.ps) { const x = s.x + s.w / 2 - cx, y = s.y + s.h / 2 - cy, f = (s.t >> 2) % 2; let im; if (s.k === 's0') im = FX.shot0(s.pal); else if (s.k === 's1') im = FX.shot1(s.pal, f); else if (s.k === 's2') im = FX.shot2(s.pal, f); else if (s.k === 'ice') im = FX.ice(f); else if (s.k === 'fire') im = FX.bread(f); else im = FX.wind((s.t >> 2) % 4); put(g, im, x, y, s.d < 0, null, .5, .5); if (s.k === 's2' && s.t % 2) G.fx.push({ k: 'p', x: s.x + s.w / 2 - s.d * 10, y: s.y + rnd(s.h), vx: -s.d * .5, vy: 0, g: 0, s: 2, c: PAL[s.pal].L, t: 0, l: 14 }); if (s.k === 'fire' && s.t % 3 === 0) G.fx.push({ k: 'puff', x: s.x + 6, y: s.y + 6, vx: 0, vy: -.3, r: 4, c: '#ff8a2e', t: 0, l: 14 }); }
}

/* ---------- 演出 ---------- */
function fxDust(x, y, d, n, c = '#fff') { if (G.sim) return; for (let i = 0; i < n; i++) G.fx.push({ k: 'puff', x: x + rnd(-4, 4), y: y - 2, vx: d * rnd(.3, 1.4) + rnd(-.5, .5), vy: rnd(-.6, 0), r: rnd(2, 3.6), c, t: 0, l: rndi(10, 18) }); }
function fxGhost(p) { G.fx.push({ k: 'img', x: p.cx, y: p.y + p.h, d: p.dir, pose: p.pose(), pal: p.pal, t: 0, l: 12 }); }
function fxRing(x, y, c, r = 22) { if (!G.sim) G.fx.push({ k: 'ring', x, y, c, r, t: 0, l: 14 }); }
function spark(x, y, c) { if (G.sim) return; for (let i = 0; i < 4; i++) G.fx.push({ k: 'p', x, y, vx: rnd(-2, 2), vy: rnd(-2, 1), g: .08, s: 2, c, t: 0, l: 12 }); }
function boom(x, y, r = 16, c = '#ffb02e') { if (G.sim) return; for (let i = 0; i < 7; i++) G.fx.push({ k: 'puff', x: x + rnd(-r, r) * .6, y: y + rnd(-r, r) * .6, vx: rnd(-.6, .6), vy: rnd(-.8, .2), r: rnd(r * .3, r * .7), c: pick(['#fff', '#ffe9a0', c]), t: -rndi(0, 5), l: rndi(14, 24) }); for (let i = 0; i < 8; i++) G.fx.push({ k: 'p', x, y, vx: rnd(-3, 3), vy: rnd(-4, 1), g: .16, s: rndi(1, 3), c: pick(['#8d93ad', c, '#fff']), t: 0, l: rndi(20, 36) }); G.fx.push({ k: 'ring', x, y, c: '#fff', r: r * 1.5, t: 0, l: 12 }); }
function buzz(n) { try { if (SAVE.opt.vib && navigator.vibrate) navigator.vibrate(n); } catch (e) { } }
function updateFX() { for (const f of G.fx) { f.t++; if (f.vx !== undefined) { f.x += f.vx; f.y += f.vy; } if (f.g) f.vy += f.g; if (f.t >= f.l) f.dead = 1; } if (G.fx.length > 320) G.fx.splice(0, G.fx.length - 320); G.fx = G.fx.filter(f => !f.dead); }
function drawFX(g, cx, cy) {
  const p = new Pen(g); for (const f of G.fx) {
    if (f.t < 0) continue; const x = f.x - cx, y = f.y - cy, k = f.t / f.l;
    if (f.k === 'p') p.r(x, y, k > .7 ? Math.max(1, f.s - 1) : f.s, k > .7 ? Math.max(1, f.s - 1) : f.s, f.c);
    else if (f.k === 'puff') { const r = f.r * (1 - k); if (r > .6) p.e(x, y, r, r, f.c); }
    else if (f.k === 'ring') { const r = f.r * (.3 + .7 * k), n = 20; for (let i = 0; i < n; i++) p.r(x + Math.cos(i / n * TAU) * r, y + Math.sin(i / n * TAU) * r, k < .5 ? 2 : 1, k < .5 ? 2 : 1, f.c); }
    else if (f.k === 'orb') { const r = 3 + Math.sin(f.t * .4) * 1.5; p.e(x, y, r + 1, r + 1, f.c).e(x, y, r - 1, r - 1, '#fff'); }
    else if (f.k === 'img') { g.globalAlpha = .4 * (1 - k); drawHero(g, x, y, f.d, f.pose, f.pal, 0, 'i'); g.globalAlpha = 1; }
    else if (f.k === 'bolt') { if (f.t % 2) bolt(g, x, y, f.x1 - cx, f.y1 - cy, f.c, f.seed + (f.t >> 1), 2); else bolt(g, x, y, f.x1 - cx, f.y1 - cy, '#fff', f.seed + (f.t >> 1)); }
    else if (f.k === 'txt') text(g, f.s, Math.round(x - textW(f.s, f.z) / 2), Math.round(y - f.t * .4), f.c, f.z);
  }
}
