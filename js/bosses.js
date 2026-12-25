'use strict';
/* ============================================================
   bosses.js  ボスの行動 (ジェネレータで1フレームずつ進む)
   ============================================================ */
const BSIZE = { senta: [34, 42], reizo: [32, 46], toast: [42, 30], sen: [34, 48], chin: [38, 40], tv: [74, 56], yu: [40, 44], kou: [38, 46], vhs: [50, 34] };
const CW = { ice: 'fire', fire: 'wind', wind: 'elec', elec: 'ice' }; // 画面の色 → 弱点
class Boss {
  constructor(id) {
    const D = BOSS[id], [w, h] = BSIZE[id], A = G.L.A; Object.assign(this, { id, D, isBoss: 1, w, h, hp: D.hp, max: D.hp, x: A.x1 - 40 - w / 2, y: A.y - h, vx: 0, vy: 0, dir: -1, t: 0, f: 0, pose: 'idle', inv: 0, fl: 0, stun: 0, stunCd: 0, alpha: 1, grav: id !== 'sen' && id !== 'tv', phase: 1, hands: [], dmgT: 0 });
    if (G.run && G.run.deep) this.hp = this.max = Math.round((id === 'senta' ? 44 : D.hp * .85) * (.8 + .05 * G.run.deep.n)); if (id === 'sen') this.y = A.y - h - 18; if (id === 'tv') { this.x = A.cx - w / 2 + 50; this.y = A.y - 34 - h; } this.ai = BAI[id](this, A);
  }
  get cx() { return this.x + this.w / 2; } get cy() { return this.y + this.h / 2; }
  hb() { return this; }
  face() { this.dir = G.P.cx < this.cx ? -1 : 1; }
  get rage() { return this.hp < this.max / 2; }
  update() {
    this.t++; if (this.inv > 0) this.inv--; if (this.fl > 0) this.fl--; if (this.stunCd > 0) this.stunCd--; const A = G.L.A;
    if (!this.mad && this.rage && this.stun <= 0 && this.id !== 'tv' && this.alpha > .9 && (this.g || this.id === 'sen')) { // 体力半分で本気モード
      this.mad = 1; G.es = []; G.wind = 0; this.vx = 0; this.jit = 0; this.alpha = 1; if (this.id === 'reizo' && this.h !== 46) { this.y -= 46 - this.h; this.h = 46; } this.ai = roar(this, A);
    }
    if (this.stun > 0) { this.stun--; if (this.stun === 0 && this.reset) { this.ai = BAI[this.id](this, A); this.reset = 0; } }
    else { const r = this.ai.next(); if (r.done) this.ai = BAI[this.id](this, A); }
    if (this.grav) { this.vy = Math.min(this.vy + .27, 6); this.y += this.vy; if (this.y + this.h >= A.y) { this.y = A.y - this.h; if (this.vy > 1) this.landed = 1; this.vy = 0; this.g = true; } else this.g = false; }
    this.x = clamp(this.x + this.vx, A.x0 + 2, A.x1 - this.w - 2);
    if (!this.safe && !G.P.dead && this.alpha > .6 && hitBox({ x: this.x + 4, y: this.y + 5, w: this.w - 8, h: this.h - 6 }, G.P)) G.P.hurt(['toast', 'yu', 'kou'].includes(this.id) ? 3 : 4, this.cx);
  }
  draw(g, cx, cy) {
    const m = this.fl > 0 && this.fl % 4 > 1 ? 'w' : null; if (this.alpha < 1) g.globalAlpha = Math.max(0, this.alpha); const sh = this.stun > 0 ? (this.t % 4 < 2 ? 1 : -1) : 0;
    const im = bossSprite(this.id, this.pose, this.f), y = this.y + this.h - cy + (this.id === 'sen' ? 8 + Math.sin(this.t * .06) * 2 : this.id === 'tv' ? 22 : 2);
    if (this.id === 'sen' || this.id === 'tv') { const p = new Pen(g), w = this.id === 'tv' ? 34 : 16; g.globalAlpha *= .3; p.e(this.cx - cx, G.L.A.y - cy + 1, w, 2.5, '#000'); g.globalAlpha = this.alpha < 1 ? Math.max(0, this.alpha) : 1; }
    put(g, im, this.cx - cx + sh + (this.jit ? (this.t % 2 ? 1 : -1) : 0), y, this.id !== 'tv' && this.dir < 0, m || (this.guard && (this.t >> 2) % 2 ? 'r' : null)); g.globalAlpha = 1;
    if (this.call) { // 旗あげの札
      const p = new Pen(g), q = this.call, x = this.cx - cx, y0 = this.y - cy - 34, r = !q.c, h = q.t < 6 ? 4 : 0; p.rr(x - 17, y0 - h, 34, 26, INK, 2).rr(x - 15, y0 + 2 - h, 30, 22, r ? '#ee2c48' : '#fffaf0', 1); if (r) p.e(x, y0 + 11 - h, 6, 6, '#ffd93b'); else p.l(x - 6, y0 + 16 - h, x + 6, y0 + 6 - h, '#2f7fc4', 3); p.r(x - 13, y0 + 20 - h, 26 * Math.max(0, 1 - q.t / q.n), 2, '#17131f');
    }
    if (this.mad && this.t % 9 === 0 && this.alpha > .9) G.fx.push({ k: 'puff', x: this.x + rnd(this.w), y: this.y + 4, vx: 0, vy: -1.1, r: rnd(2, 4), c: '#ff6a4a', t: 0, l: 20 });
    if (this.dizzy > 0) { const p = new Pen(g); for (let i = 0; i < 3; i++) { const a = this.t * .13 + i * TAU / 3; p.r(this.cx + Math.cos(a) * 17 - cx, this.y - 7 + Math.sin(a) * 4 - cy, 4, 4, INK).r(this.cx + Math.cos(a) * 17 + 1 - cx, this.y - 6 + Math.sin(a) * 4 - cy, 2, 2, '#ffd93b'); } }
    for (const h of this.hands) { const p = new Pen(g); for (let i = 0; i < 7; i++) p.e(lerp(this.cx + h.s * 30, h.x + h.w / 2, i / 7) - cx, lerp(this.y, h.y, i / 7) - cy + Math.sin(i / 7 * Math.PI) * -14, 2, 2, '#2a2436'); put(g, BS.hand(h.hot ? 1 : 0), h.x + h.w / 2 - cx, h.y + h.h + 2 - cy); }
  }
}
function hurtBoss(b, d, s) {
  if (G.bs !== 'fight' || b.alpha < .5) return; if (b.guard) { sfx('ting'); return 'block'; } if (b.inv > 0) return;
  let weak = b.D.weak; if (b.id === 'tv') weak = b.phase === 1 ? CW[b.chn] : null; let dmg = d, k = s.k;
  if (WPN[k]) { if (k === weak) { dmg = 7; b.inv = 34; if (b.stunCd <= 0) { b.stun = 26; b.stunCd = 210; b.reset = b.id !== 'tv'; b.vx = 0; if (b.reset) { b.alpha = 1; b.jit = 0; G.wind = 0; b.safe = 0; b.dizzy = 0; } rate(10); } G.fx.push({ k: 'txt', s: 'WEAK!', x: b.cx, y: b.y - 12, c: '#ffd93b', t: 0, l: 44, z: 2 }); G.stop = 6; G.shake = 6; sfx('zap'); } else { dmg = b.phase === 2 ? 3 : 2; b.inv = 14; } }
  else { b.inv = k === 's2' ? 22 : 10; if (k === 's2') dmg = s.au ? 3 : 5 + PK('dmg'); }
  b.hp -= dmg; b.fl = 10; sfx('hit'); rate(k === 's2' ? 5 : 1.6); if (k === 's2') { G.stop = Math.max(G.stop, 3); G.shake = Math.max(G.shake, 4); } if (b.hp <= 0) { b.hp = 0; G.bossDown(); }
}

/* ---- 共通の技 ---- */
function* wait(n) { for (let i = 0; i < n; i++) yield; }
/* 反撃のチャンス: 頭に星がまわる */
function* tired(b, n) { b.pose = 'idle'; b.dizzy = 1; b.vx = 0; yield* wait(n); b.dizzy = 0; }
function* roar(b, A) { b.guard = 1; b.pose = b.id === 'sen' ? 'blow' : b.id === 'chin' ? 'cast' : 'crouch'; b.jit = 1; toast(`${b.D.name}「${b.D.mad}」`, 130); sfx('roar'); G.shake = 14; if (!calm) G.flash = 10; for (let i = 0; i < 84; i++) { b.f = b.id === 'sen' ? (i >> 1) % 6 : b.id === 'chin' ? 1 + (i >> 4) % 3 : 0; if (i % 14 === 0) fxRing(b.cx, b.cy, '#ff5a3a', 60); if (i % 28 === 0) G.shake = 6; yield; } b.jit = 0; b.guard = 0; yield* ULT[b.id](b, A); }
function* glide(b, x, y, n) { const a = b.x, c = b.y; for (let i = 1; i <= n; i++) { const k = i / n, e = k * k * (3 - 2 * k); b.x = lerp(a, x, e); b.y = lerp(c, y, e); yield; } }
const spots = n => { const A = G.L.A, a = []; for (let i = 0; i < n; i++) a.push(A.x0 + (A.x1 - A.x0) * (i + .5) / n); return a; };
function icicleAt(x, delay = 46) { const A = G.L.A; shoot('icicle', x, A.top + 8, 0, 0, { w: 10, h: 18, g: .22, delay, d: 3, tele(g, p, s, cx, cy) { const X = s.x + 5 - cx + (s.delay < 20 ? (s.delay % 4 < 2 ? 1 : -1) : 0), k = Math.min(1, (delay - s.delay) / 20); g.globalAlpha = k; put(g, ES.icicle(), X, A.top - cy + 22 * k, false, null); g.globalAlpha = 1; if (s.delay % 8 < 4) p.poly([[s.x + 1 - cx, A.y - cy - 7], [s.x + 9 - cx, A.y - cy - 7], [s.x + 5 - cx, A.y - cy - 2]], '#ff5a5a'); }, land(s) { sfx('break'); for (let i = 0; i < 6; i++) G.fx.push({ k: 'p', x: s.x + 5, y: s.y + 16, vx: rnd(-2, 2), vy: rnd(-3, 0), g: .18, s: 2, c: '#bfeaff', t: 0, l: 20 }); } }); }
function fireAt(x, l = 46, delay = 0) { const A = G.L.A; shoot('flame', x, A.y - 9, 0, 0, { w: 10, h: 17, l: l + delay, delay, stay: 1, thru: 1, tele(g, p, s, cx, cy) { if (s.delay % 6 < 3) p.r(s.x - cx, A.y - cy - 3, 10, 3, '#ff8a2e'); } }); }
function toastAt(x, delay = 40) { const A = G.L.A; shoot('bread', x, A.top - 6, 0, 2.6, { w: 12, h: 12, g: .04, delay, d: 3, tele(g, p, s, cx, cy) { if (s.delay % 8 < 5) p.poly([[s.x + 1 - cx, A.y - cy - 8], [s.x + 11 - cx, A.y - cy - 8], [s.x + 6 - cx, A.y - cy - 2]], '#ff5a2e'); }, land(s) { sfx('fire'); fireAt(s.x + 6, 26); } }); }
function shock(x, v, c = '#ff8a2e') { const A = G.L.A; shoot('sh', x, A.y - 8, v, 0, { w: 12, h: 16, l: 150, d: 3, stay: 1, dr(g, p, s, cx, cy) { const X = s.x + 6 - cx, Y = A.y - cy, f = (s.t >> 2) % 2; p.poly([[X - 7, Y], [X - 2 * sgn(v), Y - 15 - f * 2], [X + 7, Y]], c).poly([[X - 4, Y], [X - sgn(v), Y - 9 - f], [X + 4, Y]], '#fff'); } }); }
function column(x, w, delay, on = 26) { const A = G.L.A; shoot('col', x, (A.top + A.y) / 2, 0, 0, { w, h: A.y - A.top, delay, l: on, d: 4, stay: 1, thru: 1, tele(g, p, s, cx, cy) { if (s.delay % 6 < 3) { g.globalAlpha = .4; p.r(s.x - cx, A.y - cy - 3, w, 3, '#ffd93b').r(s.x + w / 2 - cx, A.top - cy, 1, A.y - A.top, '#ffd93b'); g.globalAlpha = 1; } }, dr(g, p, s, cx, cy) { const X = s.x + w / 2 - cx; g.globalAlpha = .35; p.r(X - w / 2 + 2, A.top - cy, w - 4, A.y - A.top, '#ffe98a'); g.globalAlpha = 1; for (let i = -1; i <= 1; i++) bolt(g, X + i * w * .22, A.top - cy, X + i * w * .3, A.y - cy, i ? '#ffb02e' : '#fff', (s.t >> 1) + i, i ? 2 : 3); } }); }
/* 足もとから 吹きだす湯柱 */
function gush(x, w, delay, on = 34) { const A = G.L.A, H = 104; shoot('gush', x, A.y - H / 2, 0, 0, { w, h: H, delay, l: on, d: 3, stay: 1, thru: 1, tele(g, p, s, cx, cy) { const X = s.x + s.w / 2 - cx; for (let i = 0; i < 3; i++) p.r(X - 7 + i * 6 + (s.delay % 4 < 2 ? 1 : -1), A.y - cy - 3 - (s.delay * (i + 2)) % 9, 3, 3, '#fff'); if (s.delay % 6 < 3) p.r(s.x - cx, A.y - cy - 2, s.w, 2, '#ff8a6b'); }, dr(g, p, s, cx, cy) { const X = s.x + s.w / 2 - cx, k = Math.min(1, s.l / 8), Y = A.y - H - cy; p.r(X - s.w / 2 * k, Y + 6, s.w * k, H - 6, '#6cc9f0').r(X - s.w / 4 * k, Y + 6, s.w / 2 * k, H - 6, '#eafcff'); for (let i = 0; i < 5; i++) p.e(X - s.w / 2 + i * s.w / 4, Y + 6 + Math.sin(s.t + i * 2) * 3, 6 * k, 5 * k, '#eafcff'); } }); }
function ring(x, y, n, sp, c, off = 0) { for (let i = 0; i < n; i++) { const a = off + i / n * TAU; shoot('orb', x, y, Math.cos(a) * sp, Math.sin(a) * sp, { c, l: 260 }); } }
function* jumpTo(b, tx, vy = -5.6) { b.pose = 'crouch'; yield* wait(b.rage ? 14 : 22); b.pose = 'jump'; b.g = false; b.landed = 0; b.vy = vy; const n = -vy * 2 / .27; b.vx = clamp((tx - b.cx) / n, -4, 4); sfx('jump'); yield; yield; while (!b.g) yield; b.vx = 0; b.pose = 'crouch'; G.shake = 6; sfx('stomp'); fxDust(b.cx, b.y + b.h, 0, 10); }

const BAI = {
  *senta(b, A) {
    b.pose = 'idle'; b.f = 0; yield* wait(20); let last = -1; while (true) {
      let k; do k = rndi(0, b.mad ? 3 : 2); while (k === last); last = k; b.face();
      if (k === 3) { yield* ULT.senta(b, A); continue; }
      if (k === 0) { yield* jumpTo(b, G.P.cx); yield* wait(16); b.pose = 'idle'; yield* wait(34); continue; }
      if (k === 2) { // 脱水: 回りながら体当たり
        b.pose = 'crouch'; b.jit = 1; sfx('warn2'); yield* wait(46); b.jit = 0; b.vx = 2.5 * b.dir; sfx('dash'); while (b.x > A.x0 + 3 && b.x < A.x1 - b.w - 3) { b.f = (b.t >> 1) % 3; if (b.t % 5 === 0) fxDust(b.cx - b.dir * 14, A.y, -b.dir, 2, '#bdefff'); yield; } b.vx = 0; G.shake = 5; sfx('stomp'); b.dir *= -1; yield* tired(b, 62); continue;
      }
      for (let i = 0; i < 3; i++) { b.f = i % 3; shoot('bubble', b.cx + b.dir * 20, b.cy, (1 + i * .3) * b.dir, 0, { w: 14, h: 14, hp: 1, l: 260, by: b.cy + 6 - i * 8 }); sfx('blink'); yield* wait(16); } yield* wait(40);
    }
  },
  *reizo(b, A) {
    if (b.h !== 46) { b.y -= 46 - b.h; b.h = 46; } b.pose = 'idle'; yield* wait(16); let last = -1; while (true) {
      if (b.mad && last !== 3 && Math.random() < .28) { last = 3; yield* ULT.reizo(b, A); continue; }
      let k; do k = rndi(0, 2); while (k === last); last = k; b.face();
      if (k === 0) { for (let n = b.rage ? 2 : 1; n--;) { yield* jumpTo(b, G.P.cx); const S = [G.P.cx, G.P.cx + rnd(34, 60), G.P.cx - rnd(34, 60)]; if (b.rage) S.push(rnd(A.x0 + 10, A.x1 - 10)); S.forEach((x, i) => icicleAt(clamp(x, A.x0 + 10, A.x1 - 10), 44 + i * 9)); yield* wait(22); b.pose = 'idle'; yield* wait(16); b.face(); } yield* wait(26); }
      else if (k === 1) { // 扉ひらいて吹雪
        b.pose = 'open'; sfx('door'); yield* wait(34); G.wind = b.dir * .7; const n = b.rage ? 7 : 5; for (let i = 0; i < n; i++) { const lo = i % 2; shoot('shard', b.cx + b.dir * 20, A.y - (lo ? 10 : 36), 2.7 * b.dir, 0, { w: 12, h: 8, l: 160 }); sfx('ice'); yield* wait(b.rage ? 25 : 31); } G.wind = 0; yield* wait(18); b.pose = 'idle'; yield* wait(24);
      } else { // たおれて滑る
        b.pose = 'crouch'; b.jit = 1; sfx('warn2'); yield* wait(30); b.jit = 0; const h = b.h; b.pose = 'slide'; b.y += h - 22; b.h = 22; for (let n = b.rage ? 2 : 1; n--;) { b.vx = 4.1 * b.dir; sfx('dash'); while (b.x > A.x0 + 3 && b.x < A.x1 - b.w - 3) { if (b.t % 3 === 0) fxDust(b.cx - b.dir * 24, A.y, -b.dir, 2, '#dff6ff'); yield; } b.vx = 0; G.shake = 5; sfx('stomp'); b.dir *= -1; b.x += b.dir * 4; yield* wait(22); } b.y -= h - 22; b.h = h; b.pose = 'idle'; yield* wait(34);
      }
    }
  },
  *toast(b, A) {
    b.grav = true; b.safe = 0; b.pose = 'idle'; yield* wait(16); let last = -1; while (true) {
      if (b.mad && last !== 3 && Math.random() < .28) { last = 3; yield* ULT.toast(b, A); continue; }
      let k; do k = rndi(0, 2); while (k === last); last = k; b.face();
      if (k === 0) { b.pose = 'fire'; yield* wait(20); const n = b.rage ? 5 : 4; for (let i = 0; i < n; i++) { sfx('spring'); G.fx.push({ k: 'p', x: b.cx - b.dir * 6, y: b.y - 8, vx: 0, vy: -6, g: 0, s: 6, c: '#c9853c', t: 0, l: 20 }); toastAt(clamp(G.P.cx + (i % 2 ? rnd(-20, 20) : 0), A.x0 + 10, A.x1 - 10), 40); yield* wait(b.rage ? 28 : 33); } b.pose = 'idle'; yield* wait(50); }
      else if (k === 1) { b.pose = 'dash'; b.jit = 1; sfx('warn2'); for (let i = 0; i < 38; i++) { if (i % 5 === 0) fxDust(b.cx - b.dir * 18, A.y, -b.dir, 3, '#8d93ad'); b.f = (i >> 2) % 2; yield; } b.jit = 0; b.vx = 3.4 * b.dir; sfx('fire'); let n = 0; while (b.x > A.x0 + 3 && b.x < A.x1 - b.w - 3) { b.f = (n >> 2) % 2; if (++n % 18 === 0) fireAt(b.cx - b.dir * 18, b.rage ? 16 : 11); /* 跳びこえた人の着地より先に消える */ yield; } b.vx = 0; G.shake = 6; sfx('stomp'); b.dir *= -1; yield* tired(b, b.rage ? 58 : 70); b.pose = 'idle'; }
      else { for (let n = b.rage ? 2 : 1; n--;) { b.face(); if (b.rage) { b.pose = 'crouch'; yield* wait(10); } yield* jumpTo(b, G.P.cx, -6.2); shock(b.cx + 16, 2); shock(b.cx - 16, -2); yield* wait(24); b.pose = 'idle'; yield* wait(44); } }
    }
  },
  *sen(b, A) {
    const hy = A.y - b.h - 16; b.pose = 'idle'; if (b.y > hy + 4) yield* glide(b, b.x, hy, 20); yield* wait(10); let last = -1; while (true) {
      if (b.mad && last !== 3 && Math.random() < .28) { last = 3; yield* ULT.sen(b, A); continue; }
      let k; do k = rndi(0, 2); while (k === last); last = k; b.f++;
      if (k === 0) { // 風おこし
        const L = G.P.cx > A.cx; yield* glide(b, L ? A.x0 + 6 : A.x1 - b.w - 6, hy + 6, 40); b.face(); b.pose = 'blow'; sfx('wind'); const n = b.rage ? 6 : 4; for (let i = 0; i < 20; i++) { b.f = (i >> 1) % 6; yield; } G.wind = b.dir * .85; for (let i = 0; i < n; i++) { const hi = Math.random() < .4; shoot('blade', b.cx + b.dir * 20, hi ? A.y - 44 : A.y - 12, 2.5 * b.dir, 0, { w: 16, h: 14, l: 200, d: 3 }); sfx('throw'); for (let j = 0; j < (b.rage ? 30 : 37); j++) { b.f = (j >> 1) % 6; if (j % 4 === 0) G.fx.push({ k: 'p', x: b.dir > 0 ? A.x0 : A.x1, y: rnd(A.top, A.y), vx: b.dir * 7, vy: 0, g: 0, s: 2, c: '#fff', t: 0, l: 40 }); yield; } } G.wind = 0; b.pose = 'idle'; yield* wait(30);
      } else if (k === 1) { // 羽根ブーメラン
        yield* glide(b, clamp(b.x, A.x0 + 50, A.x1 - b.w - 50), hy, 30); b.face(); b.pose = 'blow'; b.jit = 1; yield* wait(22); b.jit = 0; for (let n = b.rage ? 3 : 2; n--;) { b.face(); const d = b.dir, y = n % 2 ? A.y - 12 : A.y - 40; shoot('blade', b.cx, y, 4 * d, 0, { w: 18, h: 16, l: 170, d: 3, thru: 1, up(s) { s.vx -= d * .062; } }); sfx('throw'); yield* wait(34); } b.pose = 'idle'; yield* wait(60);
      } else { // 急降下
        for (let n = b.rage ? 2 : 1; n--;) { for (let i = 0; i < 46; i++) { b.x += clamp(G.P.cx - b.w / 2 - b.x, -3, 3); b.y += (A.top + 2 - b.y) * .12; b.f = i % 6; yield; } b.pose = 'dive'; b.jit = 1; sfx('warn2'); yield* wait(16); b.jit = 0; let v = 2; while (b.y + b.h < A.y) { v += .5; b.y += v; yield; } b.y = A.y - b.h; G.shake = 8; sfx('stomp'); fxDust(b.cx, A.y, 0, 12); shock(b.cx + 14, 2.1, '#58c78b'); shock(b.cx - 14, -2.1, '#58c78b'); yield* wait(b.rage ? 34 : 56); b.pose = 'idle'; } yield* glide(b, b.x, hy, 24); yield* wait(12);
      }
    }
  },
  *chin(b, A) {
    const warp = x => warpTo(b, A, x);
    b.alpha = 1; b.pose = 'idle'; b.f = 0; yield* wait(14); let last = -1; while (true) {
      if (b.mad && last !== 3 && Math.random() < .28) { last = 3; yield* ULT.chin(b, A); continue; }
      let k; do k = rndi(0, 2); while (k === last); last = k;
      if (k === 0) { for (let n = b.rage ? 3 : 2; n--;) { yield* warp(G.P.cx > A.cx ? rnd(A.x0 + 30, A.cx - 30) : rnd(A.cx + 30, A.x1 - 30)); b.jit = 1; yield* wait(16); b.jit = 0; if (n % 2) { ring(b.cx, b.cy - 6, 8, 1.45, '#ffd93b', rnd(1)); } else { const a = Math.atan2(G.P.cy - b.cy, G.P.cx - b.cx); for (const q of [-.32, 0, .32]) shoot('orb', b.cx, b.cy - 4, Math.cos(a + q) * 2.2, Math.sin(a + q) * 2.2, { c: '#ff9d3b' }); } sfx('zap'); yield* wait(b.rage ? 32 : 42); } yield* wait(24); }
      else if (k === 1) { // 3,2,1,チン!
        yield* warp(A.cx); b.pose = 'cast'; const w = (A.x1 - A.x0) / 6, o = rndi(0, 1), N = b.rage ? 2 : 1; for (let r = 0; r < N; r++) { const st = r ? 24 : 34; for (let i = 0; i < 6; i++) if ((i + o + r) % 2) column(A.x0 + w * (i + .5), w - 4, st * 3); for (let c = 1; c <= 3; c++) { b.f = c; sfx('tick'); yield* wait(st); } b.f = 4; sfx('chin'); G.shake = 6; yield* wait(34); } b.pose = 'idle'; b.f = 0; yield* wait(48);
      } else { // ターンテーブル
        yield* warp(G.P.cx > A.cx ? A.x0 + 50 : A.x1 - 50); b.jit = 1; yield* wait(18); b.jit = 0; const n = b.rage ? 5 : 4; for (let i = 0; i < n; i++) shoot('orb', b.cx, b.cy, 0, 0, { c: '#a796ea', l: 215, thru: 1, a: i / n * TAU, up(s) { s.a += .042; const r = Math.min(74, s.t * .7) + Math.sin(s.t * .05) * 8; s.x = b.cx + Math.cos(s.a) * r - 5; s.y = b.cy + Math.sin(s.a) * r - 5; } }); sfx('zap'); for (let i = 0; i < 200; i++) { b.face(); if (i > 40) b.vx = b.dir * .55; yield; } b.vx = 0; yield* wait(26);
      }
    }
  },
  *yu(b, A) {
    b.grav = true; b.g = false; G.tubT = 0; b.pose = 'idle'; yield* wait(18); let last = -1; while (true) {
      if (b.mad && last !== 3 && Math.random() < .28) { last = 3; yield* ULT.yu(b, A); continue; }
      let k; do k = rndi(0, 2); while (k === last); last = k; b.face(); const R = b.rage;
      if (k === 0) { // かけ湯
        b.pose = 'cast'; b.jit = 1; sfx('warn2'); yield* wait(22); b.jit = 0; for (let i = 0; i < (R ? 5 : 4); i++) { b.face(); b.f = i % 2; const dx = clamp(G.P.cx + (i % 2 ? b.dir * 24 : 0) - b.cx, -190, 190); shoot('orb', b.cx, b.y + 4, dx / 52, -4.9, { g: .2, w: 13, h: 13, d: 3, c: '#6cc9f0', land(s) { sfx('splash'); gushS(s.x + 6); } }); sfx('swim'); yield* wait(R ? 27 : 33); } yield* tired(b, 54);
      } else if (k === 1) { // 湯はり: 床が熱くなるので 泳いでにげる
        b.pose = 'crouch'; sfx('door'); toast('床が あつくなる！ 泳いで 上へ！', 110); G.tubT = 104; yield* wait(20); b.grav = false; b.g = false; b.vy = 0; yield* glide(b, A.cx - b.w / 2, A.top + 14, 50); b.pose = 'cast';
        const on = R ? 170 : 140; shoot('heat', A.cx, A.y - 6, 0, 0, { w: A.x1 - A.x0, h: 12, delay: 40, l: on, d: 3, stay: 1, thru: 1, tele(g, p, s, cx, cy) { if (s.delay % 8 < 4) p.r(A.x0 - cx, A.y - cy - 3, s.w, 3, '#ff5a2e'); }, dr(g, p, s, cx, cy) { const f = Math.min(1, s.l / 10); p.r(A.x0 - cx, A.y - cy - 5 * f, s.w, 5 * f, '#ff5a2e').r(A.x0 - cx, A.y - cy - 2, s.w, 2, '#ffd86b'); for (let i = 0; i < 18; i++) p.r(A.x0 + (hash(i, 2) * s.w) - cx, A.y - 4 - (s.t * (1 + i % 3 * .4) + i * 9) % 16 - cy, 3, 3, '#ffb07a'); } });
        for (let i = 0; i < 40 + on; i++) { b.f = (i >> 3) % 2; if (i > 24 && i % (R ? 26 : 34) === 0) { shoot('orbub', rnd(A.x0 + 12, A.x1 - 12), A.y - 8, 0, -1.05, { w: 14, h: 14, hp: 1, l: 110, thru: 1, dr(g, p, s, cx, cy) { put(g, FX.bubble(), s.x + 7 - cx, s.y + 7 - cy, false, null, .5, .5); } }); sfx('blink'); } b.x += clamp(G.P.cx - b.cx, -.5, .5); yield; }
        G.tubT = 0; b.pose = 'jump'; b.grav = true; yield; while (!b.g) yield; G.shake = 7; sfx('stomp'); yield* tired(b, R ? 80 : 96);
      } else { for (let n = 2; n--;) { b.face(); yield* jumpTo(b, G.P.cx, -5.9); shock(b.cx + 16, 2, '#4fb4e6'); shock(b.cx - 16, -2, '#4fb4e6'); yield* wait(34); b.pose = 'idle'; } yield* tired(b, 46); }
    }
  },
  *kou(b, A) {
    b.call = null; b.pose = 'idle'; yield* wait(16); let last = -1; while (true) {
      if (b.mad && last !== 3 && Math.random() < .28) { last = 3; yield* ULT.kou(b, A); continue; }
      let k; do k = rndi(0, 2); while (k === last); last = k; b.face(); const R = b.rage;
      if (k === 0) { // こぶし: 音符が 波うって すすむ
        b.pose = 'cast'; b.jit = 1; yield* wait(20); b.jit = 0; for (let i = 0; i < (R ? 6 : 5); i++) { b.f = i % 3; const lo = i % 2, by = A.y - (lo ? 13 : 46); shoot('note', b.cx + b.dir * 24, by, 1.85 * b.dir, 0, { l: 190, by, w: 9, h: 10, hp: 1, up(s) { s.y = s.by + Math.sin(s.t * .13) * 7 - 5; } }); sfx('beat'); yield* wait(R ? 26 : 32); } yield* tired(b, 56);
      } else if (k === 1) { yield* flagCall(b, A, R ? 3 : 2, R ? 62 : 78); yield* tired(b, 72); }
      else { // スポットライト
        yield* jumpTo(b, G.P.cx > A.cx ? A.x0 + 40 : A.x1 - 40); b.pose = 'cast'; for (let i = 0; i < (R ? 5 : 4); i++) { b.f = i % 3; column(clamp(G.P.cx, A.x0 + 16, A.x1 - 16), 30, 42, 18); sfx('tick'); yield* wait(R ? 30 : 38); } yield* wait(20); yield* tired(b, 54);
      }
    }
  },
  *vhs(b, A) {
    b.safe = 0; b.pose = 'idle'; b.f = 0; yield* wait(16); let last = -1; while (true) {
      if (b.mad && last !== 3 && Math.random() < .28) { last = 3; yield* ULT.vhs(b, A); continue; }
      let k; do k = rndi(0, 2); while (k === last); last = k; b.face(); const R = b.rage;
      if (k === 0) { // 巻きもどし: 飛んでいった弾が もどってくる
        b.pose = 'cast'; b.jit = 1; sfx('warn2'); yield* wait(20); b.jit = 0; const n = R ? 7 : 5, a0 = b.dir > 0 ? 0 : Math.PI; for (let i = 0; i < n; i++) { const a = a0 - b.dir * (i / (n - 1) * 1.25 - .12), vx = Math.cos(a) * 2.7, vy = Math.sin(a) * 2.7; shoot('orb', b.cx + b.dir * 16, b.cy, vx, vy, { c: '#7dd6c0', l: 220, thru: 1, d: 3, up(s) { s.vx = s.t < 48 ? vx : s.t < 70 ? 0 : -vx * 1.25; s.vy = s.t < 48 ? vy : s.t < 70 ? 0 : -vy * 1.25; if (s.t === 60) s.c = '#ff7a9a'; return s.t < 116; } }); } sfx('zap'); yield* wait(56); b.f = 1; sfx('rew'); yield* wait(62); b.f = 0; yield* tired(b, 54);
      } else if (k === 1) { // 突進 → 録画した自分が もう一度おそう
        b.pose = 'crouch'; b.jit = 1; sfx('warn2'); yield* wait(36); b.jit = 0; b.pose = 'dash'; b.vx = 3.7 * b.dir; sfx('dash'); const tr = [], d0 = b.dir; while (b.x > A.x0 + 3 && b.x < A.x1 - b.w - 3) { tr.push(b.x); yield; } b.vx = 0; G.shake = 5; sfx('stomp'); b.dir *= -1; b.pose = 'cast'; b.f = 1; sfx('rew'); yield* wait(12);
        for (let q = 0; q < (R ? 2 : 1); q++) { const path = q ? tr.slice().reverse() : tr, d = q ? -d0 : d0; if (path.length < 8) break; shoot('gho', path[0] + b.w / 2, A.y - b.h / 2, 0, 0, { w: b.w - 10, h: b.h - 6, delay: 30, l: path.length, d: 3, stay: 1, thru: 1, tele(g, p, s, cx, cy) { if (s.delay % 6 < 3) { g.globalAlpha = .4; put(g, bossSprite('vhs', 'dash', 1), path[0] + 25 - cx, A.y - cy + 2, d < 0, 'i'); g.globalAlpha = 1; } }, up(s) { s.x = path[Math.min(path.length - 1, s.t - 31 < 0 ? 0 : s.t - 31)] + 5; }, dr(g, p, s, cx, cy) { g.globalAlpha = .72; put(g, bossSprite('vhs', 'dash', 1), s.x + s.w / 2 - cx, A.y - cy + 2, d < 0, 'i'); g.globalAlpha = 1; } }); yield* wait(34 + path.length); } b.f = 0; yield* tired(b, 66);
      } else { // 早送り
        b.pose = 'cast'; b.f = 2; sfx('chan'); yield* wait(26); const n = R ? 9 : 7; let hi = 0, run = 0; for (let i = 0; i < n; i++) { const h = Math.random() < .5 ? 1 : 0; run = h === hi ? run + 1 : 1; hi = run > 2 ? 1 - h : h; if (run > 2) run = 1; shoot('shard', b.cx + b.dir * 26, A.y - (hi ? 38 : 10), 3.2 * b.dir, 0, { w: 12, h: 8, l: 150 }); sfx('shot'); yield* wait(R ? 25 : 30); } b.f = 0; yield* tired(b, 60);
      }
    }
  },
  *tv(b, A) {
    const hy = A.y - 34 - b.h, low = A.y - 6 - b.h, order = ['ice', 'fire', 'wind', 'elec'];
    if (b.phase === 1) {
      let i = rndi(0, 3), side = 1; while (true) {
        b.chn = order[i % 4]; i += rndi(1, 3); b.pose = b.chn; sfx('chan'); G.fx.push({ k: 'txt', s: { ice: '1CH', fire: '2CH', wind: '3CH', elec: '4CH' }[b.chn], x: b.cx, y: b.y - 22, c: WPN[b.chn].c, t: 0, l: 50 }); yield* wait(24);
        const c = b.chn, R = b.rage; side = G.P.cx > A.cx ? -1 : 1;
        if (c === 'ice') { yield* glide(b, A.cx - b.w / 2 + side * 60, hy, 40); for (let n = R ? 4 : 3; n--;) { icicleAt(clamp(G.P.cx, A.x0 + 10, A.x1 - 10), 38); icicleAt(rnd(A.x0 + 10, A.x1 - 10), 50); yield* wait(34); } }
        else if (c === 'fire') { yield* glide(b, A.cx - b.w / 2, hy, 40); for (let n = R ? 6 : 4; n--;) { toastAt(clamp(G.P.cx, A.x0 + 10, A.x1 - 10), 34); sfx('spring'); yield* wait(26); } }
        else if (c === 'wind') { yield* glide(b, side < 0 ? A.x0 + 6 : A.x1 - b.w - 6, hy, 40); const d = -side; G.wind = d * .8; sfx('wind'); for (let n = R ? 5 : 4; n--;) { shoot('blade', b.cx + d * 30, n % 3 === 1 ? A.y - 44 : A.y - 12, 2.5 * d, 0, { w: 16, h: 14, d: 3, l: 200 }); sfx('throw'); yield* wait(38); } G.wind = 0; }
        else { yield* glide(b, A.cx - b.w / 2, hy - 2, 40); const w = (A.x1 - A.x0) / 6, o = rndi(0, 1); for (let r = 0; r < (R ? 2 : 1); r++) { for (let q = 0; q < 6; q++) if ((q + o + r) % 2) column(A.x0 + w * (q + .5), w - 4, 78); for (let q = 0; q < 3; q++) { sfx('tick'); yield* wait(26); } sfx('chin'); G.shake = 6; yield* wait(30); } }
        yield* wait(16); b.jit = 1; sfx('warn2'); yield* wait(24); b.jit = 0; yield* glide(b, b.x, low, 18); G.shake = 6; sfx('stomp'); yield* tired(b, R ? 84 : 100); b.pose = b.chn; yield* glide(b, b.x, hy, 22);
      }
    } else {
      b.pose = 'rage'; b.hands = [-1, 1].map(s => ({ s, x: A.cx + s * 100 - 12, y: A.top + 6, w: 24, h: 28, hot: 0 })); const H = b.hands, home = h => { h.tx = A.cx + h.s * 100 - 12; h.ty = A.top + 6; }; H.forEach(home);
      yield* glide(b, A.cx - b.w / 2, hy - 2, 40); let last = -1; const tick = b.pt = () => { b.f = (b.t >> 2) % 6; for (const h of H) { if (!h.busy) { h.x += (h.tx - h.x) * .1; h.y += (h.ty - h.y) * .1; } if (!G.P.dead && hitBox({ x: h.x + 3, y: h.y + 3, w: h.w - 6, h: h.h - 4 }, G.P) && h.hot) G.P.hurt(4, h.x + 12); } };
      const w2 = function* (n) { for (let i = 0; i < n; i++) { tick(); yield; } }; b.stunCd = 1e9;
      while (true) {
        let k; do k = rndi(0, 3); while (k === last); last = k; const fast = b.hp < b.max * .4;
        if (k === 0) { // コンセントたたきつけ
          for (let n = fast ? 4 : 3; n--;) { const h = H[n % 2]; h.busy = 1; for (let i = 0; i < (fast ? 28 : 38); i++) { h.x += clamp(G.P.cx - 12 - h.x, -4, 4); h.y += (A.top + 4 - h.y) * .15; h.hot = i > 18; tick(); yield; } yield* w2(9); let v = 3; while (h.y + h.h < A.y) { v += .7; h.y = Math.min(A.y - h.h, h.y + v); tick(); yield; } G.shake = 8; sfx('stomp'); fxDust(h.x + 12, A.y, 0, 8); shock(h.x + 26, 2.2, '#ffd93b'); shock(h.x - 2, -2.2, '#ffd93b'); yield* w2(16); h.hot = 0; h.busy = 0; home(h); yield* w2(fast ? 8 : 18); }
        } else if (k === 1) { // 走査線ビーム: 低い=とぶ / 高い=とばない
          for (let n = fast ? 4 : 3; n--;) { const hi = Math.random() < .35, y = hi ? A.y - 44 : A.y - 9; sfx('warn2'); shoot('beam', A.cx, y, 0, 0, { w: A.x1 - A.x0, h: hi ? 20 : 12, delay: fast ? 34 : 42, l: 20, d: 4, stay: 1, thru: 1, tele(g, p, s, cx, cy) { if (s.delay % 6 < 3) p.r(s.x - cx, y - cy, s.w, 1, '#ff4d4d'); p.poly([[s.x - cx, y - cy - 4], [s.x - cx + 7, y - cy], [s.x - cx, y - cy + 4]], '#ff4d4d').poly([[s.x + s.w - cx, y - cy - 4], [s.x + s.w - cx - 7, y - cy], [s.x + s.w - cx, y - cy + 4]], '#ff4d4d'); }, dr(g, p, s, cx, cy) { const q = s.h / 2 * Math.min(1, s.l / 6); p.r(s.x - cx, y - q - cy, s.w, q * 2, '#ff5a8a').r(s.x - cx, y - q * .5 - cy, s.w, q, '#fff'); } }); yield* w2(fast ? 34 : 42); sfx('shot2'); G.shake = 4; yield* w2(fast ? 24 : 34); }
        } else if (k === 2) { // 砂嵐
          for (let r = 0; r < (fast ? 3 : 2); r++) { const gap = clamp(Math.floor((G.P.cx - A.x0) / 32) + pick([-2, 2, -1, 1]), 0, 8); for (let i = 0; i < 9; i++) if (Math.abs(i - gap) > (fast ? 0 : 1) || (fast && i !== gap)) shoot('noise', A.x0 + 16 + i * 32, A.top + 6, 0, 1.5, { delay: 24 + Math.abs(i - gap) * 3, l: 220, d: 3, tele(g, p, s, cx, cy) { if (s.delay % 6 < 3) p.r(s.x + 2 - cx, A.top - cy, 6, 3, '#fff'); } }); sfx('fire'); yield* w2(64); }
        } else { ring(b.cx, b.cy, fast ? 12 : 10, 1.5, '#ff5a8a', rnd(1)); sfx('zap'); yield* w2(34); ring(b.cx, b.cy, fast ? 12 : 10, 1.5, '#ff5a8a', rnd(1)); sfx('zap'); yield* w2(40); }
        b.jit = 1; sfx('warn2'); const lx = b.x + clamp(G.P.cx - b.cx, -50, 50); yield* w2(24); b.jit = 0; yield* glideT(b, lx, low, 26, tick); G.shake = 5; sfx('stomp'); b.dizzy = 1; yield* w2(fast ? 72 : 88); b.dizzy = 0; yield* glideT(b, A.cx - b.w / 2, hy - 2, 26, tick);
      }
    }
  }
};
function gushS(x) { const A = G.L.A; shoot('flame', x, A.y - 12, 0, 0, { w: 14, h: 22, l: 24, d: 2, stay: 1, thru: 1, dr(g, p, s, cx, cy) { const X = s.x + 7 - cx, h = 22 * Math.min(1, s.l / 10, s.t / 4); p.r(X - 6, A.y - cy - h, 12, h, '#6cc9f0').r(X - 3, A.y - cy - h, 6, h, '#eafcff').e(X, A.y - cy - h, 8, 4, '#eafcff'); } }); }
/* 紅白 旗あげ: 札の色に 世界を あわせる(ジャンプで切りかえ) */
function* flagCall(b, A, n, wt) {
  if (!SAVE.hintF && !G.run.deep) { SAVE.hintF = 1; persist(); toast('札と 同じ色に なるまで ジャンプ！', 220); } b.pose = 'cast'; let c = 1 - G.rw;
  for (let i = 0; i < n; i++) { b.call = { c, t: 0, n: wt }; sfx('call'); for (let t = 0; t < wt; t++) { b.call.t = t; b.f = (t >> 3) % 3; if (t === wt - 30 || t === wt - 16) sfx('tick'); yield; } b.call = null; const ok = G.rw === c; fxRing(b.cx, b.cy, c ? '#fff' : '#ff4a64', 120); G.shake = 5; if (ok) { sfx('check'); rate(6); } else { sfx('big'); if (!calm) G.flash = 6; G.P.hurt(3, b.cx); } yield* wait(24); c = Math.random() < .7 ? 1 - G.rw : G.rw; }
}
function* glideT(b, x, y, n, f) { const g = glide(b, x, y, n); while (!g.next().done) { f(); yield; } }

function* warpTo(b, A, x) { sfx('zap'); for (let i = 0; i < 12; i++) { b.alpha = 1 - i / 12; yield; } b.alpha = 0; yield* wait(10); b.x = clamp(x - b.w / 2, A.x0 + 4, A.x1 - b.w - 4); b.y = A.y - b.h; b.face(); for (let i = 0; i < 12; i++) { b.alpha = i / 12; yield; } b.alpha = 1; }

/* ---- 本気モードの必殺技 (体力が半分を切ると使う) ---- */
const ULT = {
  *yu(b, A) { // 源泉かけ流し: 湯柱が はしから順に。あいた所へ
    b.grav = true; b.face(); b.pose = 'crouch'; b.jit = 1; sfx('warn2'); yield* wait(26); b.jit = 0; b.pose = 'cast'; const n = 7, w = (A.x1 - A.x0) / n;
    for (let r = 0; r < 2; r++) { const d = r ? 1 : 0; for (let i = 0; i < n; i++) gush(A.x0 + w * ((d ? n - 1 - i : i) + .5), w - 14, 46 + i * 19, 20); for (let i = 0; i < 46 + n * 19 + 10; i++) { b.f = (i >> 2) % 2; if (i > 46 && i % 19 === 8) sfx('splash'); yield; } }
    for (let i = 0; i < 2; i++) { const o = i % 2; for (let q = 0; q < n; q++) if (q % 2 === o) gush(A.x0 + w * (q + .5), w - 12, 58, 22); yield* wait(58); sfx('splash'); G.shake = 6; yield* wait(34); } yield* tired(b, 92);
  },
  *kou(b, A) { // 大トリ: 旗あげ 4連発
    b.call = null; b.face(); b.pose = 'crouch'; b.jit = 1; sfx('fan'); yield* wait(40); b.jit = 0; yield* flagCall(b, A, 4, 52); ring(b.cx, b.cy, 10, 1.5, '#ff5a78', rnd(1)); sfx('zap'); yield* wait(60); yield* tired(b, 96);
  },
  *vhs(b, A) { // 一時停止: まわりに とめた弾が 順に とんでくる
    b.face(); b.pose = 'cast'; b.f = 1; b.jit = 1; sfx('warn2'); yield* wait(24); b.jit = 0;
    for (let r = 0; r < 2; r++) { const n = 8, X = G.P.cx, Y = A.y - 34; for (let i = 0; i < n; i++) { const a = -Math.PI * i / (n - 1), x = clamp(X + Math.cos(a) * 92, A.x0 + 8, A.x1 - 8), y = clamp(Y + Math.sin(a) * 62, A.top + 8, A.y - 12), go = 50 + ((i * 3 + r) % n) * 15; let v = null; shoot('orb', x, y, 0, 0, { c: '#ffd24a', l: 330, thru: 1, d: 3, up(s) { s.safe = s.t < 26; if (s.t === go) { v = aim(s.x + 5, s.y + 5, 2.9); s.vx = v[0]; s.vy = v[1]; s.c = '#ff7a9a'; sfx('shot'); } if (s.t > go + 90) return false; } }); } sfx('chan'); yield* wait(50 + n * 15 + 24); }
    b.f = 0; yield* tired(b, 94);
  },
  *senta(b, A) { // 泡まつり: 泡が輪になって広がる。うてば消える
    b.face(); b.pose = 'crouch'; b.jit = 1; sfx('warn2'); yield* wait(28); b.jit = 0; b.pose = 'idle';
    for (let r = 0; r < 2; r++) { for (let i = 0; i < 7; i++) { const a = -Math.PI * (i + (r ? .5 : 0)) / 6.5, v = 1.25; shoot('orbub', b.cx, b.cy - 4, Math.cos(a) * v, Math.sin(a) * v, { w: 14, h: 14, hp: 1, l: 230, dr(g, p, s, cx, cy) { put(g, FX.bubble(), s.x + 7 - cx, s.y + 7 - cy, false, null, .5, .5); } }); } sfx('blink'); for (let i = 0; i < 46; i++) { b.f = (i >> 1) % 3; yield; } } b.f = 0; yield* tired(b, 74);
  },
  *reizo(b, A) { // 絶対零度: 床が凍り、つららが端から順に落ちる
    b.face(); b.pose = 'open'; b.jit = 1; sfx('door'); yield* wait(26); b.jit = 0; G.iceF = 560; sfx('freeze'); G.shake = 8; if (!calm) G.flash = 6; const n = 9, w = (A.x1 - A.x0) / n;
    for (let r = 0; r < 2; r++) { const d = r ? b.dir < 0 : b.dir > 0; for (let i = 0; i < n; i++) icicleAt(A.x0 + w * ((d ? i : n - 1 - i) + .5), 34 + i * 11); yield* wait(34 + n * 11 + 12); }
    for (const lo of [1, 0, 1]) { b.face(); shoot('shard', b.cx + b.dir * 20, A.y - (lo ? 10 : 36), 2.6 * b.dir, 0, { w: 12, h: 8, l: 170 }); sfx('ice'); yield* wait(34); } yield* tired(b, 84);
  },
  *toast(b, A) { // 朝食ラッシュ: 天井の上へ とび、安全な列をのこして パンの雨
    b.face(); b.pose = 'crouch'; b.jit = 1; sfx('warn2'); yield* wait(30); b.jit = 0; b.pose = 'jump'; b.vy = -10.5; b.g = false; b.vx = 0; sfx('spring'); yield; while (b.y + b.h > A.top - 14 && b.vy < 0) yield; b.grav = false; b.vy = 0; b.y = A.top - 90; b.safe = 1;
    const n = 7, w = (A.x1 - A.x0) / n; let ok = clamp(Math.floor((G.P.cx - A.x0) / w), 0, n - 1);
    for (let r = 0; r < 3; r++) { ok = clamp(ok + pick([-2, -1, 1, 2]), 0, n - 1); if (ok === 0 && r) ok = 1; for (let i = 0; i < n; i++) if (i !== ok) toastAt(A.x0 + w * (i + .5), 46 + Math.abs(i - ok) * 2); yield* wait(96); }
    b.x = clamp(G.P.cx - b.w / 2, A.x0 + 4, A.x1 - b.w - 4); sfx('warn2'); for (let i = 0; i < 48; i++) { if (i % 6 === 0) { fxDust(b.cx, A.y, 0, 3, '#ffb02e'); G.fx.push({ k: 'ring', x: b.cx, y: A.y - 2, c: '#ff5a2e', r: 24, t: 0, l: 8 }); } if (i < 16) b.x += clamp(G.P.cx - b.cx, -2, 2); yield; } b.safe = 0; b.grav = true; b.vy = 4; b.g = false; b.y = A.top - 40; yield; yield; while (!b.g) yield; G.shake = 10; sfx('stomp'); shock(b.cx + 16, 2.2); shock(b.cx - 16, -2.2); yield* tired(b, 96);
  },
  *sen(b, A) { // 大旋風: まん中で風をおこして すいよせる
    yield* glide(b, A.cx - b.w / 2, A.y - b.h - 12, 34); b.pose = 'blow'; b.jit = 1; sfx('warn2'); for (let i = 0; i < 26; i++) { b.f = (i >> 1) % 6; yield; } b.jit = 0;
    for (let i = 0; i < 230; i++) { b.f = i % 6; const dx = b.cx - G.P.cx; G.wind = Math.abs(dx) > 8 ? sgn(dx) * (i > 200 ? .4 : 1) : 0; if (i % 45 === 0) sfx('wind'); if (i % 3 === 0) { const s = i % 2 ? 1 : -1; G.fx.push({ k: 'p', x: b.cx + s * 140, y: rnd(A.top + 20, A.y), vx: -s * 6, vy: 0, g: 0, s: 2, c: '#fff', t: 0, l: 22 }); } if (i % 50 === 24) { for (const s of [-1, 1]) shoot('blade', b.cx + s * 20, A.y - 12, 2.2 * s, 0, { w: 16, h: 14, l: 120, d: 3 }); sfx('throw'); } yield; }
    G.wind = 0; b.pose = 'idle'; yield* glide(b, b.x, A.y - b.h, 14); G.shake = 4; yield* tired(b, 100); yield* glide(b, b.x, A.y - b.h - 16, 20);
  },
  *chin(b, A) { // 1500ワット: 床がターンテーブルになり、熱線が追いかける
    yield* warpTo(b, A, A.cx); b.pose = 'cast'; b.f = 1; b.jit = 1; sfx('warn2'); yield* wait(24); b.jit = 0; let d = pick([-1, 1]);
    for (let i = 0; i < 7; i++) { if (i === 4) { d *= -1; sfx('chan'); } b.f = 1 + i % 3; G.wind = d * .75; column(clamp(G.P.cx + d * 14, A.x0 + 16, A.x1 - 16), 32, 44, 20); if (i > 3) column(clamp(G.P.cx - d * 70, A.x0 + 16, A.x1 - 16), 28, 52, 20); sfx('tick'); for (let q = 0; q < 42; q++) { if (q % 4 === 0) G.fx.push({ k: 'p', x: rnd(A.x0, A.x1), y: A.y - 2, vx: d * 2.4, vy: 0, g: 0, s: 2, c: '#ffd93b', t: 0, l: 16 }); yield; } }
    G.wind = 0; b.f = 4; sfx('chin'); yield* wait(30); b.f = 0; yield* tired(b, 90);
  }
};
