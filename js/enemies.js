'use strict';
/* ============================================================
   enemies.js  ザコ敵・敵弾・トラップ・アイテム
   ============================================================ */
const near = (e, d) => Math.abs(G.P.cx - (e.x + e.w / 2)) < d;
const face = e => { e.dir = G.P.cx < e.x + e.w / 2 ? -1 : 1; };
const level2 = (e, q = 26) => Math.abs((G.P.y + G.P.h) - (e.y + e.h)) < q;
function gravity(e) { e.vy = Math.min((e.vy || 0) + .25, 5); const r = moveY(e, e.vy); if (r) e.vy = 0; e.g = r > 0; return r > 0; }
function edge(e) { const x = e.dir > 0 ? e.x + e.w + 2 : e.x - 2, tx = Math.floor(x / TS), ty = Math.floor((e.y + e.h + 4) / TS); return !(solid(tx, ty) || oneway(tx, ty)); }
function walk(e, v) { if (!gravity(e)) return; if (edge(e) || moveX(e, v * e.dir)) e.dir *= -1; }
function shoot(k, x, y, vx, vy, o) { const s = Object.assign({ k, x: x - 5, y: y - 5, w: 10, h: 10, vx, vy, d: 2, t: 0, l: 200 }, o); if (o && o.w) { s.x = x - s.w / 2; s.y = y - s.h / 2; } G.es.push(s); return s; }
const aim = (x, y, sp) => { const a = Math.atan2(G.P.cy - y, G.P.cx - x); return [Math.cos(a) * sp, Math.sin(a) * sp]; };

const ENEMY = {
  b: { w: 14, h: 18, hp: 2, d: 3, up(e) { walk(e, .6); }, im: e => ES.battery((e.t >> 3) % 4) },
  p: {
    w: 16, h: 16, hp: 3, d: 3, up(e) { const g = gravity(e); if (g) { face(e); e.c = (e.c || 0) + 1; e.vx = 0; if (e.c > 38) { e.vy = near(e, 60) ? -3.6 : -4.6; e.vx = 1.5 * e.dir; e.c = -rndi(0, 16); sfx('jump'); } } else if (moveX(e, e.vx || 0)) e.vx = 0; },
    im: e => ES.plug(!e.g ? 2 : e.c > 24 ? 1 : 0)
  },
  d: { w: 14, h: 18, hp: 1, d: 3, up(e) { if (e.by === undefined) e.by = e.y; face(e); const f = e.t % 170 > 100; e.x += e.dir * (f ? .95 : .4); if (f) e.by += clamp(G.P.cy - 8 - e.by, -.55, .55); e.y = e.by + Math.sin(e.t * .06) * 9; }, im: e => ES.bulb((e.t >> 1) % 2) },
  k: {
    w: 20, h: 18, hp: 3, d: 3, up(e) { gravity(e); face(e); e.c = (e.c || 0) + (near(e, 170) ? 1 : 0); const c = e.c % 130; e.open = c > 70 && c < 122; if (c === 86) { const x = e.x + 10, y = e.y + 2; for (const a of [-.5, 0, .5]) shoot('rice', x, y, Math.cos(a) * 2.1 * e.dir, Math.sin(a) * 2.1 - .2); sfx('throw'); } },
    block: (e, s) => !e.open && s.k !== 'fire' && s.k !== 's2', im: e => ES.cooker(e.open ? 1 : 0)
  },
  y: { w: 18, h: 20, hp: 3, d: 3, up(e) { gravity(e); face(e); e.c = (e.c || 0) + (near(e, 180) ? 1 : 0); const c = e.c % 130; e.hot = c > 70; if (c > 92 && c % 9 === 0) { shoot('flame', e.x + 9 + e.dir * 14, e.y + 6, 2.3 * e.dir, 0, { l: 42 }); if (c % 18 === 0) sfx('fire'); } }, im: e => ES.dryer(e.hot && (e.t >> 2) % 2 ? 1 : 0) },
  R: {
    w: 26, h: 12, hp: 4, d: 3, up(e) { if (e.c > 0) { e.c--; gravity(e); return; } const s = near(e, 120) && level2(e, 14) && (G.P.cx - e.x) * e.dir > 0; if (s && !e.rush) { e.rush = 1; e.c = 16; sfx('warn2'); } if (e.rush) { if (gravity(e) && (edge(e) || moveX(e, 2.5 * e.dir))) { e.dir *= -1; e.rush = 0; e.c = 45; } } else walk(e, .5); },
    im: e => ES.roomba(e.rush ? 1 : 0)
  },
  W: {
    w: 32, h: 36, hp: 12, d: 4, big: 1, up(e) { const g = gravity(e); e.c = (e.c || 0) + (near(e, 200) ? 1 : 0); if (g) { face(e); e.vx = 0; const c = e.c % 170; if (c === 40 || c === 62 || c === 84) { shoot('bubble', e.x + 16 + e.dir * 14, e.y + 18, 1.15 * e.dir, 0, { w: 14, h: 14, hp: 1, l: 240, by: e.y + 18 - (c % 3) * 8 }); sfx('blink'); } if (c === 140) { e.vy = -4.4; e.vx = 1.1 * e.dir; e.air = 1; e.c++; } if (e.air && c > 143) { e.air = 0; G.shake = 5; sfx('stomp'); } } else moveX(e, e.vx || 0); },
    im: e => ES.washer((e.t >> 2) % 8)
  },
  t: { w: 20, h: 14, hp: 3, d: 3, up(e) { gravity(e); face(e); e.c = (e.c || 0) + (near(e, 180) ? 1 : 0); const c = e.c % 110; e.hot = c > 60 && c < 84; if (c === 84) { const dx = clamp(G.P.cx - e.x - 10, -110, 110); shoot('bread', e.x + 10, e.y - 4, dx / 50, -4.9, { g: .2, w: 12, h: 12 }); sfx('spring'); } }, im: e => ES.popper(e.hot ? 1 : 0) },
  c: { w: 32, h: 14, hp: 4, d: 3, top: 1, up(e) { e.c = (e.c || 0) + (near(e, 110) ? 1 : 0); const c = e.c % 120; e.hot = c > 50 && c < 82; if (c === 80) { for (const a of [-1, 0, 1]) shoot('shard', e.x + 16 + a * 9, e.y + 18, a * .9, 2.3); sfx('ice'); } }, im: e => ES.aircon(e.hot ? 1 : 0) },
  g: { w: 16, h: 18, hp: 2, d: 3, up(e) { if (!near(e, 180)) return; face(e); const a = Math.atan2(G.P.cy - e.y - 9, G.P.cx - e.x - 8); e.x += Math.cos(a) * .55; e.y += Math.sin(a) * .5 + Math.sin(e.t * .07) * .4; }, im: e => ES.ghost((e.t >> 3) % 2) },
  A: {
    w: 24, h: 24, hp: 8, d: 5, top: 1, up(e) { if (e.by === undefined) { e.by = e.y; e.st = 0; e.c = 0; } e.c++; if (e.st === 0) { if (near(e, 30) && G.P.y > e.y) { e.st = 1; e.c = 0; } } else if (e.st === 1) { if (e.c > 16) { e.st = 2; e.vy = 0; } } else if (e.st === 2) { e.vy = Math.min(e.vy + .45, 7); if (moveY(e, e.vy) > 0) { e.st = 3; e.c = 0; G.shake = 6; sfx('stomp'); fxDust(e.x + 12, e.y + 24, 0, 8); } } else if (e.st === 3) { if (e.c > 44) e.st = 4; } else { e.y -= 1; if (e.y <= e.by) { e.y = e.by; e.st = 0; } } },
    im: e => ES.iron(e.st > 0 && e.st < 3 ? 1 : 0), ox: e => e.st === 1 ? (e.t % 2 ? 1 : -1) : 0
  },
  V: { // カメラ: ねらいを定めて 速い弾を1発
    w: 16, h: 22, hp: 3, d: 3, up(e) { gravity(e); e.c = (e.c || 0) + (near(e, 190) ? 1 : 0); const c = e.c % 170; e.hot = c > 70 && c < 122; if (c < 108) { face(e); e.aim = [G.P.cx, G.P.cy]; } if (c === 72) sfx('warn2'); if (c === 122) { const x = e.x + 8 + e.dir * 10, y = e.y + 6, a = Math.atan2(e.aim[1] - y, e.aim[0] - x); shoot('ray', x, y, Math.cos(a) * 5.4, Math.sin(a) * 5.4, { w: 9, h: 9, l: 70, d: 3 }); sfx('shot1'); } },
    im: e => ES.camera(e.hot && (e.t >> 2) % 2 ? 1 : 0), over(g, p, e, cx, cy) { if (!e.hot || !e.aim) return; const x = e.x + 8 + e.dir * 10, y = e.y + 6, a = Math.atan2(e.aim[1] - y, e.aim[0] - x), lock = e.c % 170 >= 108; for (let i = 6; i < 200; i += 7) if (lock || (i + e.t) % 14 < 7) p.r(x + Math.cos(a) * i - cx, y + Math.sin(a) * i - cy, lock ? 3 : 2, 1, lock ? '#fff' : '#ff4d4d'); }
  },
  q: { w: 24, h: 18, hp: 5, d: 3, up(e) { gravity(e); face(e); e.c = (e.c || 0) + (near(e, 190) ? 1 : 0); const c = e.c % 190; e.hot = c > 84 && c < 152 && (c >> 3) % 2; if (c === 100 || c === 120 || c === 140) { shoot('note', e.x + 12 + e.dir * 14, e.y + 6, 1.7 * e.dir, 0, { l: 190, by: e.y + 4, w: 9, h: 10, hp: 1, up(s) { s.y = s.by + Math.sin(s.t * .11) * 15 - 6; } }); sfx('beat'); } }, im: e => ES.radio(e.hot ? 1 : 0) }, // ラジカセ: 音符が波うつ
  a: { // アヒル: 湯にうかぶ
    w: 18, h: 16, hp: 2, d: 3, up(e) { const wy = waterY(segAt(e.x + 9)); if (wy !== null && e.y + 11 > wy) { e.vy = Math.max((e.vy || 0) - .3, -1.6); if (e.y + 11 - wy < 3) e.vy *= .6; if (moveY(e, e.vy)) e.vy = 0; } else gravity(e); if (moveX(e, .55 * e.dir)) e.dir *= -1; e.c = (e.c || 0) + (near(e, 170) ? 1 : 0); if (e.c % 150 === 149) { face(e); shoot('bubble', e.x + 9 + e.dir * 10, e.y + 4, 1.1 * e.dir, 0, { w: 14, h: 14, hp: 1, l: 200, by: e.y + 4 }); sfx('quack'); } }, im: e => ES.duck(e.c % 150 > 134 ? 1 : 0)
  },
  m: { // マイク: こちらが ジャンプすると いっしょに跳ねる
    w: 14, h: 24, hp: 3, d: 3, up(e) { const g = gravity(e); face(e); if (e.rw !== G.rw) { if (e.rw !== undefined && g && near(e, 150)) { e.vy = -4.2; e.vx = .9 * e.dir; } e.rw = G.rw; } if (!e.g) { if (moveX(e, e.vx || 0)) e.vx = 0; } e.c = (e.c || 0) + (near(e, 180) ? 1 : 0); const c = e.c % 140; e.hot = c > 84 && c < 112; if (c === 100) { const [x, y] = aim(e.x + 7, e.y + 6, 1.9); shoot('note', e.x + 7 + e.dir * 8, e.y + 6, x, y, { l: 150, w: 9, h: 10, hp: 1 }); sfx('beat'); } }, im: e => ES.mic(e.hot ? 1 : 0)
  },
  f: { // カセット: 飛びだして 巻きもどる
    w: 22, h: 15, hp: 3, d: 3, up(e) { if (e.by === undefined) { e.by = e.y; e.bx = e.x; e.c = 0; } if (!e.c && !near(e, 150)) { face(e); e.y = e.by + Math.sin(e.t * .06) * 4; return; } if (!e.c) { face(e); e.d0 = e.dir; e.ty = clamp(G.P.cy - 8, e.by - 40, e.by + 60); } e.c++; const c = e.c, k = c < 34 ? 0 : c < 78 ? (c - 34) / 44 : c < 96 ? 1 : c < 140 ? 1 - (c - 96) / 44 : 0; e.x = e.bx + e.d0 * 112 * k; e.y = lerp(e.by, e.ty, k); e.rwd = c >= 96 && c < 140; if (c === 20) sfx('warn2'); if (c === 96) sfx('rew'); if (c > 190) e.c = 0; }, im: e => ES.cassette((e.t >> 2) % 3), ox: e => e.c > 8 && e.c < 34 ? (e.t % 2 ? 1 : -1) : 0,
    over(g, p, e, cx, cy) { if (e.rwd && (e.t >> 2) % 2) for (const o of [0, 6]) p.poly([[e.x + 10 + o - cx, e.y - 9 - cy], [e.x + 4 + o - cx, e.y - 6 - cy], [e.x + 10 + o - cx, e.y - 3 - cy]], '#fff'); }
  },
  j: { w: 8, h: 16, hp: 1, d: 3, top: 1, nofz: 1, up(e) { e.c = e.c || 0; if (!e.st) { if (near(e, 26) && G.P.y > e.y) { e.st = 1; e.c = 0; sfx('ice'); } } else if (e.st === 1) { if (++e.c > 18) e.st = 2; } else { e.vy = Math.min((e.vy || 0) + .3, 5.5); if (moveY(e, e.vy)) { e.dead = 1; sfx('break'); for (let i = 0; i < 6; i++) G.fx.push({ k: 'p', x: e.x + 4, y: e.y + 16, vx: rnd(-2, 2), vy: rnd(-2.6, 0), g: .18, s: 2, c: '#bfeaff', t: 0, l: 22 }); } } }, im: () => ES.icicle(), ox: e => e.st === 1 ? (e.t % 4 < 2 ? 1 : -1) : 0 }
};
function spawnEnemy(k, x, y, id) { const D = ENEMY[k], e = { k, D, w: D.w, h: D.h, hp: Math.round(D.hp * (G.run.deep ? 1 + .1 * (G.run.deep.n - 1) : 1)), d: D.d, x: x - D.w / 2, y: D.top ? y - TS : y - D.h, dir: -1, t: rndi(0, 60), vy: 0, fl: 0, fz: 0, id }; G.en.push(e); return e; }

function hurtFoe(e, d, s) {
  if (e.isBoss) return hurtBoss(e, d, s);
  if (e.fz > 0) { shatter(e, s); return; }
  if (s.k !== 'gold' && e.D.block && e.D.block(e, s)) { sfx('ting'); return 'block'; }
  if (s.k === 'ice' && !e.D.nofz && !e.D.big) { e.fz = 260; e.fl = 3; sfx('freeze'); for (let i = 0; i < 6; i++) G.fx.push({ k: 'p', x: e.x + rnd(e.w), y: e.y + rnd(e.h), vx: rnd(-1, 1), vy: rnd(-1.5, 0), g: .05, s: 2, c: '#fff', t: 0, l: 24 }); return; }
  e.hp -= d; e.fl = 5; if (e.hp <= 0) killFoe(e); else sfx('hit');
}
function killFoe(e, n = 1) { e.dead = 1; G.run.kill++; G.stop = Math.max(G.stop, e.D.big ? 8 : 2); boom(e.x + e.w / 2, e.y + e.h / 2, e.D.big ? 26 : 15); sfx('boom'); if (e.D.big) G.shake = 8; const x = e.x + e.w / 2, y = e.y + e.h / 2; if (e.k === 'j') return; comboKill(e); const c = (e.D.big ? 5 : 1 + (Math.random() < .5 ? 1 : 0)) * n; for (let i = 0; i < c; i++) drop('o', x, y); const r = Math.random(), low = G.P.hp < G.P.max * .4; if (e.D.big) drop('H', x, y); else if (r < (low ? .3 : .12)) drop('h', x, y); else if (r > .9) drop('e', x, y); }
function shatter(e, s) { e.fz = 0; sfx('break'); for (let i = 0; i < 12; i++) G.fx.push({ k: 'p', x: e.x + rnd(e.w), y: e.y + rnd(e.h), vx: rnd(-3, 3), vy: rnd(-3.5, 0), g: .18, s: rndi(2, 4), c: pick(['#bfeaff', '#fff', '#5fb4ea']), t: 0, l: 34 }); G.fx.push({ k: 'txt', s: 'x2', x: e.x + e.w / 2, y: e.y - 4, c: '#7df4ff', t: 0, l: 40 }); killFoe(e, 2); }
function updateEnemies() {
  const x0 = G.cam.x - 48, x1 = G.cam.x + G.VW + 48, y0 = G.cam.y - 60, y1 = G.cam.y + G.VH + 60, P = G.P; G.pl = G.pl.filter(p => !p.ice);
  for (const e of G.en) {
    if (e.fl > 0) e.fl--; if (e.x + e.w < x0 || e.x > x1 || e.y > y1 || e.y + e.h < y0) continue; e.t++;
    if (e.fz > 0) { e.fz--; if (e.k !== 'd' && e.k !== 'g' && e.k !== 'A') gravity(e); G.pl.push({ ice: 1, x: e.x - 1, y: e.y, w: e.w + 2, dx: 0, dy: 0 }); continue; }
    e.D.up(e); if (e.y > (segAt(e.x).y + segAt(e.x).h) * TS + 40) e.dead = 1; if (!e.dead && !P.dead && hitBox({ x: e.x + 2, y: e.y + 2, w: e.w - 4, h: e.h - 3 }, P)) if (G.gold > 0) hurtFoe(e, 99, { k: 'gold', d: P.dir }); else P.hurt(e.d, e.x + e.w / 2);
  }
  G.en = G.en.filter(e => !e.dead);
}
function drawEnemies(g, cx, cy) {
  for (const e of G.en) {
    const x = e.x + e.w / 2 - cx, y = e.y + e.h - cy; if (x < -40 || x > G.VW + 40 || y < -10 || y > G.VH + 60) continue; const im = e.D.im(e), m = e.fl > 0 && e.fl % 4 > 1 ? 'w' : e.fz > 0 ? 'i' : null, sh = e.fz > 0 && e.fz < 60 ? (e.fz % 4 < 2 ? 1 : -1) : 0;
    put(g, im, x + (e.D.ox ? e.D.ox(e) : 0) + sh, y + 1, e.dir < 0, m); if (e.D.over && e.fz <= 0) e.D.over(g, new Pen(g), e, cx, cy); if (e.fz > 0) { const p = new Pen(g); g.globalAlpha = .45; p.rr(x - e.w / 2 - 3, y - e.h - 2, e.w + 6, e.h + 3, '#bfeaff', 2); g.globalAlpha = .9; p.r(x - e.w / 2 - 1, y - e.h - 2, e.w + 2, 2, '#fff').l(x - e.w / 2 + 1, y - e.h + 6, x - e.w / 2 + 5, y - e.h + 2, '#fff'); g.globalAlpha = 1; }
  }
}

/* ---------- 敵の弾 ---------- */
function updateES() {
  const P = G.P; for (const s of G.es) {
    s.t++; if (s.delay > 0) { s.delay--; continue; } if (s.up && s.up(s) === false) { s.dead = 1; continue; } if (s.g) s.vy = Math.min(s.vy + s.g, 5); if (s.k === 'bubble') { s.vx *= .996; s.y = s.by + Math.sin(s.t * .05) * 14 - s.t * .06; }
    s.x += s.vx; s.y += s.vy; if (--s.l <= 0) { s.dead = 1; continue; }
    if (!s.thru) { const tx = Math.floor((s.x + s.w / 2) / TS), ty = Math.floor((s.y + s.h / 2 + (s.vy > 1 ? 4 : 0)) / TS); if (solid(tx, ty)) { if (s.land) s.land(s, ty * TS); else spark(s.x + s.w / 2, s.y + s.h / 2, '#fff'); s.dead = 1; continue; } }
    if (!P.dead && !s.safe && hitBox({ x: s.x + 1, y: s.y + 1, w: s.w - 2, h: s.h - 2 }, P)) { if (P.hurt(s.d, s.x + s.w / 2) !== false && !s.stay) s.dead = 1; }
  } G.es = G.es.filter(s => !s.dead);
}
function drawES(g, cx, cy) {
  const p = new Pen(g); for (const s of G.es) {
    const x = s.x + s.w / 2 - cx, y = s.y + s.h / 2 - cy, f = (s.t >> 2) % 2; if (s.delay > 0) { if (s.tele) s.tele(g, p, s, cx, cy); continue; }
    if (s.dr) { s.dr(g, p, s, cx, cy); continue; }
    if (s.k === 'rice') p.e(x, y, 5, 4, INK).e(x, y, 4, 3, '#fff').r(x - 2, y - 2, 2, 1, '#ffe9b0'); else if (s.k === 'flame') put(g, FX.flame(f), x, y + 10, false, null); else if (s.k === 'bubble') put(g, FX.bubble(), x, y, false, null, .5, .5); else if (s.k === 'bread') put(g, FX.bread(f), x, y, false, null, .5, .5);
    else if (s.k === 'shard') { g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(Math.round(Math.atan2(s.vy, s.vx) / (Math.PI / 8)) * Math.PI / 8); g.drawImage(FX.shard(), -8, -5); g.restore(); } else if (s.k === 'blade') put(g, FX.blade((s.t >> 1) % 4), x, y, false, null, .5, .5); else if (s.k === 'orb') put(g, FX.orb(s.c || '#ffd93b', f), x, y, false, null, .5, .5); else if (s.k === 'icicle') put(g, ES.icicle(), x, y, false, null, .5, .5); else if (s.k === 'note') put(g, FX.note(f), x, y, false, null, .5, .5); else if (s.k === 'ray') { for (let i = 0; i < 4; i++) p.e(x - s.vx * i * .9, y - s.vy * i * .9, 5 - i, 5 - i, i ? '#ff5a5a' : '#fff'); } else if (s.k === 'noise') for (let i = 0; i < 8; i++) p.r(x - 5 + hash(i, s.t) * 10, y - 5 + hash(s.t, i) * 10, 3, 2, i % 2 ? '#fff' : '#55556a');
  }
}

/* ---------- 仕掛け(足場・火柱・バリア・チェックポイント) ---------- */
function setupTraps(L) {
  G.traps = []; G.pl = [];
  const lifts = L.ents.filter(e => e.k === 'L'); for (let i = 0; i + 1 < lifts.length; i += 2) { const a = lifts[i], b = lifts[i + 1], sp = (b.tx - a.tx) * TS, n = Math.max(1, Math.round(sp / 118)); L.rope = L.rope || []; L.rope.push([a.tx * TS, b.tx * TS + 40, a.ty * TS]); for (let k = 0; k < n; k++) { const p = { k: 'L', bx: a.tx * TS, by: a.ty * TS, sp, o: k * sp / n, w: 40, dx: 0, dy: 0 }; platAt(p, G.T); G.pl.push(p); } }
  for (const e of L.ents) {
    const x = e.tx * TS + 8, y = (e.ty + 1) * TS;
    if (e.k === '@') G.traps.push({ k: '@', x, y });
    if (e.k === 'M' || e.k === 'N') G.pl.push({ k: e.k, bx: x - 24, by: y - TS, x: x - 24, y: y - TS, w: 48, dx: 0, dy: 0, ph: e.tx * 7 });
    else if (e.k === 'F') G.pl.push({ k: 'F', bx: x - 8, by: y - TS, x: x - 8, y: y - TS, w: 32, dx: 0, dy: 0, c: 0, land() { if (!this.c && !G.sim) { this.c = 1; sfx('blink'); } } });
    else if (e.k === 'J') G.traps.push({ k: 'J', x, y: y - TS, o: (e.tx * 37) % 150, z: e.seg.zap });
    else if (e.k === 'Z') { let ty = e.ty + 1; while (!solid(e.tx, ty) && ty < e.ty + 30) ty++; G.traps.push({ k: 'Z', x, y: y, y1: ty * TS, o: (e.tx * 41) % 160, z: e.seg.zap }); }
    else if (e.k === '!') G.traps.push({ k: '!', x, y });
    else if (e.k === 'C') G.traps.push({ k: 'C', x, y, on: false, id: e.id });
    else if (e.k === '?') G.traps.push({ k: '?', x, y, i: L.hc = (L.hc || 0) + 1 });
  }
}
/* z: ザッピング回廊では そのチャンネルのときだけ動く */
const zwin = ch => { if (zapNow() !== ch) return 0; const u = zapT(); return u < 60 ? 0 : u < 104 ? 1 : u < 168 ? 2 : 0; };
const jet = t => { if (t.z) return zwin('fire'); const c = (G.T + t.o) % 150; return c < 78 ? 0 : c < 100 ? 1 : 2; };
const bar = t => { if (t.z) return zwin('elec'); const c = (G.T + t.o) % 160; return c < 84 ? 0 : c < 106 ? 1 : 2; };
/* 時刻だけで決まる足場の位置 */
function platAt(p, T) {
  if (p.k === 'M') p.x = p.bx + Math.sin((T + p.ph) * .021) * 44; else if (p.k === 'N') p.y = p.by + Math.sin((T + p.ph) * .019) * 48;
  else if (p.k === 'L') { const u = (T * 1.05 + p.o) % p.sp; p.x = p.bx + u; p.y = p.by + Math.sin(u * .022) * 9; p.off = u < 6 || u > p.sp - 14; }
}
function updatePlats() {
  for (const p of G.pl) {
    if (p.ice) continue; const ox = p.x, oy = p.y; if (p.k !== 'F') platAt(p, G.T);
    else if (p.c) { p.c++; if (p.c > 26) { p.vy = (p.vy || 0) + .22; p.y += p.vy; } if (p.c > 170) { p.c = 0; p.vy = 0; p.y = p.by; p.x = p.bx; p.dx = p.dy = 0; p.off = false; continue; } p.off = p.c > 60; }
    p.dx = p.x - ox; p.dy = p.y - oy; if (Math.abs(p.dx) > 20) p.dx = p.dy = 0;
  }
}
/* 触れると危険かどうか(探索ツールからも使う) */
function trapHit(P) {
  for (const t of G.traps) {
    if (t.k === 'J' && jet(t) === 2 && hitBox({ x: t.x - 5, y: t.y - 44, w: 10, h: 44 }, P)) return t; if (t.k === 'Z' && bar(t) === 2 && hitBox({ x: t.x - 3, y: t.y, w: 6, h: t.y1 - t.y }, P)) return t;
  } return null;
}
function updateTraps() {
  const P = G.P; if (P.dead) return; const t = trapHit(P); if (t) P.hurt(3, t.x);
  for (const q of G.traps) {
    if (q.k === '@' && P.cx > q.x - 16) deepClear();
    if (q.x < G.cam.x - 20 || q.x > G.cam.x + G.VW + 20) continue; if (!G.still && q.k === 'J' && (q.z ? jet(q) === 2 && zapT() === 104 : (G.T + q.o) % 150 === 100)) sfx('fire'); if (!G.still && q.k === 'Z' && (q.z ? bar(q) === 2 && zapT() === 104 : (G.T + q.o) % 160 === 106)) sfx('zap');
    if (q.k === 'C' && !q.on && Math.abs(P.cx - q.x) < 14 && Math.abs(P.y + P.h - q.y) < 24) { q.on = true; G.run.cp = { x: q.x, y: q.y, id: q.id }; P.hp = Math.min(P.max, P.hp + 5); for (const k of WK) P.en[k] = Math.min(28, P.en[k] + 8); sfx('check'); fxRing(q.x, q.y - 16, '#7dffb0', 30); G.fx.push({ k: 'txt', s: 'SAVE', x: q.x, y: q.y - 38, c: '#7dffb0', t: 0, l: 50 }); if (!SAVE.cm || Math.random() < .5) { SAVE.cm = 1; toast(pick(['CMのあとも まだまだ続く！', 'ここまでの放送を 録画しました', 'このあと ボスも 登場予定！', 'チャンネルは そのままで！']), 120); } }
    if (q.k === '?' && Math.abs(P.cx - q.x) < 34 && Math.abs(P.y + P.h - q.y) < 60) { if (G.hint !== q.i) { G.hint = q.i; const h = G.L.def.hints[q.i - 1]; if (h) toast(h[Input.touch ? 0 : 1], 230); } }
  }
}
function drawTraps(g, cx, cy, th = G.L.th) {
  const p = new Pen(g), T = G.T; for (const [a, b, y] of G.L.rope || []) { const Y = y - 58 - cy; if (b < cx || a > cx + G.VW) continue; p.r(a - cx, Y, b - a, 2, INK).r(a - cx, Y, b - a, 1, '#f7fbf5'); for (const q of G.pl) if (q.k === 'L' && !q.off && q.bx === a) for (const o of [5, q.w - 6]) p.l(q.x + o - cx, q.y - cy, q.x + q.w / 2 - cx, Y, '#50556e'); }
  for (const t of G.traps) {
    const x = t.x - cx, y = t.y - cy; if (x < -40 || x > G.VW + 40) continue;
    if (t.k === 'J') { const s = jet(t); if (s === 1) { if ((T >> 1) % 2) p.r(x - 3 + rnd(-2, 2), y - 5, 5, 5, '#ffb02e'); } else if (s === 2) for (let i = 0; i < 4; i++) put(g, FX.flame((T + i * 3 >> 2) % 2), x + Math.sin(T * .5 + i) * 1.5, y - i * 10, i % 2, null); }
    else if (t.k === 'Z') { const s = bar(t), h = t.y1 - t.y; p.rr(x - 6, y - 5, 12, 8, '#50556e', 2).r(x - 3, y + 1, 6, 3, s ? '#ffd02e' : '#8a8fa6').rr(x - 6, y + h - 3, 12, 5, '#50556e', 1); if (s === 1) { g.globalAlpha = (T >> 1) % 2 ? .6 : .15; p.r(x, y + 4, 1, h - 6, '#ffd02e'); g.globalAlpha = 1; } else if (s === 2) { bolt(g, x, y + 3, x, y + h - 3, '#ffb02e', T >> 1, 3); bolt(g, x, y + 3, x, y + h - 3, '#fff', T >> 1, 1); } }
    else if (t.k === 'C') put(g, FX.outlet(t.on ? 1 : 0), x, y); else if (t.k === '@') put(g, FX.goal((T >> 4) % 2), x, y); else if (t.k === '?') put(g, FX.sign(), x, y + 1); else if (t.k === '!') put(g, FX.up((T >> 4) % 2), x, y + 1);
  }
  for (const q of G.pl) if (!q.ice && !(q.k === 'L' && q.off) && !(q.off && q.y > G.cam.y + G.VH + 30)) { const x = q.x - cx + (q.k === 'F' && q.c > 0 && q.c < 27 ? (T % 2 ? 1 : -1) : 0); g.drawImage(FX.plat(th, q.w), Math.round(x), Math.round(q.y - cy) - 2); }
}

/* ---------- アイテム ---------- */
function drop(k, x, y) { if (G.sim) return; G.it.push({ k, x: x - 5, y: y - 5, w: 10, h: 10, vx: rnd(-1.4, 1.4), vy: rnd(-3.6, -2), t: 0, l: 480 }); }
function updateItems() {
  const P = G.P; for (const i of G.it) {
    i.t++; if (!i.fix) { if (--i.l <= 0) { i.dead = 1; continue; } i.vy = Math.min(i.vy + .18, 4); if (moveX(i, i.vx)) i.vx *= -.6; const v = i.vy; if (moveY(i, i.vy) > 0) { i.vy = v > 1.2 ? -v * .45 : 0; i.vx *= .7; } }
    const dx = P.cx - i.x - 5, dy = P.cy - i.y - 5; if (UP('magnet') && !P.dead && (i.k === 'o' || i.k === 'O') && Math.hypot(dx, dy) < 74 && i.t > 14) { i.pull = 1; } if (i.pull) { const q = Math.hypot(dx, dy) || 1; i.x += dx / q * 3.6; i.y += dy / q * 3.6; }
    if (!P.dead && i.t > 6 && hitBox({ x: i.x - 3, y: i.y - 3, w: i.w + 6, h: i.h + 6 }, P)) collect(i);
  } G.it = G.it.filter(i => !i.dead);
}
function collect(i) {
  const P = G.P; i.dead = 1; if (i.id) G.run.taken.add(i.id); const tx = (s, c) => G.fx.push({ k: 'txt', s, x: i.x + 5, y: i.y - 4, c, t: 0, l: 34 });
  const mul = (G.gold > 0 ? 2 : 1) * (1 + PK('shop')); if (i.k === 'o') { G.run.screw += mul; sfx('coin'); rate(.7); } else if (i.k === 'O') { G.run.screw += 10 * mul; sfx('gem'); tx('+' + 10 * mul, '#7df4ff'); rate(4); }
  else if (i.k === 'h') { P.hp = Math.min(P.max, P.hp + 3); sfx('heal'); } else if (i.k === 'H') { P.hp = Math.min(P.max, P.hp + 8); sfx('heal'); }
  else if (i.k === 'e') { for (const k of WK) P.en[k] = Math.min(28, P.en[k] + 14); sfx('heal'); }
  else if (i.k === 'T') { G.run.tapes.add(i.n); rate(20); G.run.screw += 20; sfx('tape'); tx('+20', '#ffd24a'); fxRing(i.x + 5, i.y + 5, '#ffd24a', 34); toast('思い出のビデオ を見つけた！'); }
}
function drawItems(g, cx, cy) {
  for (const i of G.it) { if (!i.fix && i.l < 90 && (i.t >> 1) % 2) continue; const x = i.x + 5 - cx, y = i.y + 5 - cy + (i.fix ? Math.sin(i.t * .07 + i.x) * 1.6 : 0); if (x < -20 || x > G.VW + 20) continue; const f = (i.t >> 3) % 4; put(g, i.k === 'o' ? FX.screw(f) : i.k === 'O' ? FX.bigscrew(f) : i.k === 'h' ? FX.heal(0) : i.k === 'H' ? FX.heal(1) : i.k === 'e' ? FX.energy() : FX.tape((i.t >> 4) % 2), x, y, false, null, .5, .5); }
}
