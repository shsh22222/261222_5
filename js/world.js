'use strict';
/* ============================================================
   world.js  地形・背景・当たり判定・仕掛け
   ============================================================ */
const TS = 16;
const G = { st: 'title', T: 0, L: null, P: null, en: [], ps: [], es: [], fx: [], it: [], pl: [], traps: [], cam: { x: 0, y: 0, lx: 0 }, shake: 0, stop: 0, slow: 0, boss: null, bs: '', dark: 0, wind: 0, sim: false, rt: 0, rtQ: 0, gold: 0, focus: 0, combo: 0, comboT: 0, rew: null, rise: null, iceF: 0, rw: 0, body: null, tub: 0, tubT: 0, still: false, hist: [], zt: 0, vth: '', VW: 256, VH: 208 };
const sfx = n => { if (!G.sim) Snd.sfx(n); };

/* ---------- 色 ---------- */
const TH = {
  sofa: { a: '#8f4538', b: '#74342f', c: '#b5654a', t: '#e0a070', tl: '#f7cf9a', d: '#4c2026' },
  ice: { a: '#5fa9d8', b: '#4489bd', c: '#8fd0f0', t: '#f4fcff', tl: '#ffffff', d: '#1f4f82' },
  fire: { a: '#6e3040', b: '#54212f', c: '#8f4450', t: '#d98a3a', tl: '#ffcb78', d: '#2f1020' },
  wind: { a: '#e8dcc2', b: '#d2c19f', c: '#fff6e2', t: '#4cbf5a', tl: '#a8ec7a', d: '#8f7f66' },
  elec: { a: '#4d3f86', b: '#3b2f6c', c: '#6d5cb0', t: '#ffd02e', tl: '#fff3a0', d: '#1c1440' },
  tv: { a: '#343a5e', b: '#262b49', c: '#4d5584', t: '#c9cede', tl: '#ffffff', d: '#12132a' },
  yu: { a: '#7fbdb8', b: '#639f9f', c: '#b9e4dc', t: '#b9793e', tl: '#efc588', d: '#264f5c' },
  kou: { a: '#37313f', b: '#292431', c: '#554c60', t: '#f2c14a', tl: '#fff0b0', d: '#100d16' },
  vhs: { a: '#66513d', b: '#4e3d2c', c: '#866c50', t: '#e6dcc4', tl: '#ffffff', d: '#20170e' }
};
const SOLID = new Set(['#', 'i', '<', '>', 'I', '*', 'J']);
function tile(tx, ty) { const L = G.L; if (tx < 0 || tx >= L.W) return '#'; const r = ty - L.r0; if (r < 0) return L.grid[tx] === '#' ? '#' : '.'; if (r >= L.H) return '.'; return L.grid[r * L.W + tx]; }
function setTile(tx, ty, c) { const L = G.L; L.grid[(ty - L.r0) * L.W + tx] = c; }
/* 紅白ブロック: X=紅 w=白。ジャンプのたびに入れかわる。体が重なっている間は かたまらない */
const rwOn = c => c === 'X' ? !G.rw : !!G.rw;
function rwSolid(c, tx, ty) { if (!rwOn(c)) return false; const b = G.body; return !(b && b.x < tx * TS + TS && b.x + b.w > tx * TS && b.y < ty * TS + TS && b.y + b.h > ty * TS); }
function solid(tx, ty) { const c = tile(tx, ty); return SOLID.has(c) || (c === 'D' && G.L.shut) || ((c === 'X' || c === 'w') && rwSolid(c, tx, ty)); }
/* 湯の水面の高さ。tide があると 6秒で 増えたり減ったりする */
const TIDE = 360;
function waterY(s) { if (s.arena) return G.tub > 3 ? G.L.A.y - G.tub : null; return s.water === undefined ? null : (s.y + s.water + (s.tide ? Math.sin(G.T * TAU / TIDE) * s.tide : 0)) * TS; }
/* 一時停止の館: 何も押さず 地面で止まっているあいだ、世界の時間が止まる */
const isStill = (p, c) => !!segAt(p.cx).pause && p.g && !(c.l || c.r || c.j || c.d || c.s) && Math.abs(p.vx) < .3 && p.dashT <= 0 && p.shT <= 0 && p.hurtT <= 0;
const blinkOn = k => ((G.T - 80 * (k - 1)) % 240 + 240) % 240 < 130;
const blinkLeft = k => 130 - ((G.T - 80 * (k - 1)) % 240 + 240) % 240;
function oneway(tx, ty) { const c = tile(tx, ty); return c === '=' || ((c === '1' || c === '2' || c === '3') && blinkOn(+c)); }

/* ---------- 移動と衝突 ---------- */
function moveX(e, d) {
  if (!d) return 0; const nx = e.x + d, y0 = Math.floor(e.y / TS), y1 = Math.floor((e.y + e.h - .01) / TS);
  if (d > 0) { const t = Math.floor((nx + e.w - .01) / TS), o = Math.floor((e.x + e.w - .01) / TS); if (t > o) for (let y = y0; y <= y1; y++) if (solid(t, y)) { e.x = t * TS - e.w; return 1; } }
  else { const t = Math.floor(nx / TS), o = Math.floor(e.x / TS); if (t < o) for (let y = y0; y <= y1; y++) if (solid(t, y)) { e.x = (t + 1) * TS; return -1; } }
  e.x = nx; return 0;
}
function moveY(e, d, plats) {
  if (!d) return 0; const ny = e.y + d, x0 = Math.floor(e.x / TS), x1 = Math.floor((e.x + e.w - .01) / TS); e.ride = null;
  if (d > 0) {
    const ob = e.y + e.h, t = Math.floor((ny + e.h - .01) / TS), o = Math.floor((ob - .01) / TS); let best = 1e9, ride = null;
    if (t > o) for (let x = x0; x <= x1; x++) if (solid(x, t) || oneway(x, t)) best = t * TS;
    if (plats) for (const p of G.pl) if (!p.off && ob <= p.y - p.dy + 1.5 && ny + e.h >= p.y && e.x + e.w > p.x && e.x < p.x + p.w && p.y < best) { best = p.y; ride = p; }
    if (best < 1e9) { e.y = best - e.h; e.ride = ride; return 1; }
  } else { const t = Math.floor(ny / TS), o = Math.floor(e.y / TS); if (t < o) for (let x = x0; x <= x1; x++) if (solid(x, t)) { e.y = (t + 1) * TS; return -1; } }
  e.y = ny; return 0;
}
const hitBox = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/* ---------- ステージ構築 ---------- */
function buildLevel(def, opt = {}) {
  const L = { def, th: def.th || def.id, ents: [], segs: [], shut: false, zc: 0 }; let x = 0;
  const list = opt.arena ? [{ y: 0, m: ('#'.repeat(14) + '\n').repeat(12) + '#'.repeat(14) }, { y: 0, m: def.arena || ARENA, arena: 1, pause: def.pause }] : def.deep ? def.segs : [...def.segs, { y: def.hall, m: HALL }, { y: def.hall, m: def.arena || ARENA, arena: 1, pause: def.pause }];
  let lo = 1e9, hi = -1e9;
  for (const s of list) { const m = parseMap(s.m); L.segs.push({ x, y: s.y, w: m.w, h: m.h, rows: m.rows, dark: !!s.dark, arena: !!s.arena, rise: s.rise, flash: s.flash, zap: s.zap, water: s.water, tide: s.tide, pause: s.pause }); x += m.w; lo = Math.min(lo, s.y); hi = Math.max(hi, s.y + m.h); }
  L.W = x + 12; L.r0 = lo - 10; L.H = hi + 6 - L.r0; L.grid = new Array(L.W * L.H).fill('#');
  let tid = 0; const E = 'bpdkyRWtcgjAVqamfLPC?oOhHeTFMNZJ!@';
  for (const s of L.segs) {
    for (let c = 0; c < s.w; c++) {
      for (let r = 0; r < L.H; r++) {
        const y = r + L.r0, k = y - s.y; let ch;
        if (k < 0) ch = s.rows[0][c] === '#' || s.rows[0][c] === 'Z' ? '#' : '.'; else if (k >= s.h) { const b = s.rows[s.h - 1][c]; ch = b === '.' || b === 'u' ? '.' : b === '%' && k < s.h + 4 ? '%' : '#'; }
        else ch = s.rows[k][c];
        if (k >= 0 && k < s.h && E.includes(ch)) { L.ents.push({ k: ch, tx: s.x + c, ty: y, id: ++tid, seg: s }); ch = ch === 'J' ? 'J' : ch === 'Z' ? '#' : zoneNear(s, k, c); }
        L.grid[r * L.W + s.x + c] = ch;
      }
    }
  }
  function zoneNear(s, k, c) { for (const [dy, dx] of [[0, -1], [0, 1], [-1, 0]]) { const q = (s.rows[k + dy] || '')[c + dx]; if (q === 'u' || q === 'l' || q === 'r') return q; } return '.'; }
  L.rwb = L.segs.some(s => s.rows.some(r => /[Xw]/.test(r))); L.ct = {}; L.chunks = []; const a = L.segs.find(s => s.arena); if (!a) { L.A = null; return L; } L.A = { x0: (a.x + 1) * TS, x1: (a.x + a.w - 1) * TS, y: (a.y + 10) * TS, top: (a.y + 2) * TS, seg: a };
  L.A.cx = (L.A.x0 + L.A.x1) / 2; return L;
}
function segAt(x) { const t = x / TS; for (const s of G.L.segs) if (t < s.x + s.w) return s; return G.L.segs[G.L.segs.length - 1]; }

/* ---------- 地形の描画(16列ごとにキャッシュ) ---------- */
function drawTile(p, th, c, x, y, tx, ty) {
  const C = TH[th], isS = (a, b) => { const q = tile(a, b); return q === '#' || q === 'i' || q === 'J' || q === '<' || q === '>'; };
  if (c === '#' || c === 'i' || c === 'J') {
    const u = isS(tx, ty - 1), d = isS(tx, ty + 1), l = isS(tx - 1, ty), r = isS(tx + 1, ty), h = hash(tx, ty);
    const deep = u && isS(tx, ty - 2) && l && r && d && isS(tx - 1, ty - 1) && isS(tx + 1, ty - 1) && isS(tx - 1, ty + 1) && isS(tx + 1, ty + 1);
    const a = deep ? C.b : C.a, b = deep ? mix(C.b, C.d, .45) : C.b; p.r(x, y, 16, 16, a);
    if (th === 'sofa') { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) p.r(x + i * 4, y + j * 4, 2, 2, b); if ((tx % 4 === 0) && (ty % 3 === 0) && u) p.e(x + 8, y + 8, 3, 3, C.d).r(x + 7, y + 6, 2, 1, C.t); }
    else if (th === 'ice') { p.r(x, y + 15, 16, 1, b).r(x + 15, y, 1, 16, b).r(x, y, 16, 1, deep ? a : C.c).r(x, y, 1, 16, deep ? a : C.c); if (h < .4) p.l(x + 4, y + 10, x + 10, y + 4, C.c).l(x + 7, y + 11, x + 11, y + 7, C.c); }
    else if (th === 'fire') { p.r(x, y + 7, 16, 1, b).r(x, y + 15, 16, 1, b).r(x + (ty % 2 ? 4 : 11), y, 1, 7, b).r(x + (ty % 2 ? 11 : 4), y + 8, 1, 7, b); if (h < .2) p.r(x + 5, y + 2, 5, 4, C.c); }
    else if (th === 'wind') { p.r(x, y + 15, 16, 1, b); if (u && (tx % 2 === 0)) { const lit = h < .45; p.r(x + 3, y + 3, 9, 9, C.d).r(x + 4, y + 4, 7, 7, lit ? '#ffd86b' : '#6fa9b8').r(x + 4, y + 4, 7, 2, lit ? '#fff0b0' : '#9fd0da').r(x + 7, y + 4, 1, 7, C.d); } }
    else if (th === 'elec') { p.r(x, y, 16, 1, deep ? a : C.c).r(x, y + 15, 16, 1, b).r(x + 15, y, 1, 16, b).r(x + 2, y + 2, 2, 2, b).r(x + 12, y + 12, 2, 2, b); if (h < .16) p.r(x + 4, y + 6, 8, 4, C.d).r(x + 5, y + 7, 2, 2, '#7dffb0').r(x + 9, y + 7, 2, 2, '#ff6b5e'); else if (h > .85) p.r(x, y + 6, 16, 3, C.d).r(x, y + 7, 16, 1, '#e0486e'); }
    else if (th === 'yu') { for (const [i, j] of [[0, 0], [8, 0], [0, 8], [8, 8]]) p.r(x + i, y + j + 7, 8, 1, b).r(x + i + 7, y + j, 1, 8, b).r(x + i, y + j, 7, 1, deep ? a : C.c); if (h < .1) p.r(x + 1, y + 1, 6, 6, '#e8857a').r(x + 1, y + 1, 6, 1, '#ffb9ae'); else if (h > .9) p.r(x + 9, y + 9, 6, 6, '#4f93c0').r(x + 9, y + 9, 6, 1, '#9fd0ee'); }
    else if (th === 'kou') { for (let i = 0; i < 4; i++) p.l(x + i * 4, y + 15, x + i * 4 + 3, y + 12, b).r(x + i * 4 + 1, y + 3, 1, 1, b).r(x + i * 4 + 3, y + 8, 1, 1, b); if ((tx + ty * 3) % 7 === 0 && !deep) p.e(x + 8, y + 7, 4, 4, '#8c6a1e').e(x + 8, y + 7, 2.5, 2.5, C.a).r(x + 7, y + 6, 2, 2, '#f2c14a'); }
    else if (th === 'vhs') { p.r(x, y + 7, 16, 1, b).r(x, y + 15, 16, 1, b).r(x + (ty % 2 ? 5 : 12), y, 1, 7, b).r(x + (ty % 2 ? 12 : 5), y + 8, 1, 7, b); if (h < .06) p.r(x + 2, y + 2, 12, 9, '#1d1a22').r(x + 3, y + 3, 10, 3, ['#ffd24a', '#7dd6c0', '#ff9d8a'][tx % 3]).e(x + 5.5, y + 8.5, 1.5, 1.5, '#fff').e(x + 10.5, y + 8.5, 1.5, 1.5, '#fff'); }
    else { p.r(x, y + 15, 16, 1, b).r(x + 15, y, 1, 16, b); if (h < .2) { ['#e6e6e6', '#e8d43a', '#3ac6d8', '#3fbf55', '#c944b8', '#d8372f'].forEach((q, i) => p.r(x + 2 + i * 2, y + 4, 2, 8, deep ? mix(q, C.d, .55) : q)); } else if (h > .8) p.r(x + 4, y + 4, 8, 1, C.c).r(x + 4, y + 7, 8, 1, C.c).r(x + 4, y + 10, 8, 1, C.c); }
    if (c === 'i') { p.r(x, y, 16, 16, '#9fdcf7').r(x, y + 9, 16, 7, '#6fbfe8').l(x + 3, y + 12, x + 11, y + 4, '#d8f4ff', 2).r(x, y + 15, 16, 1, '#4a9fd0'); }
    if (!d) p.r(x, y + 13, 16, 3, C.d);
    if (!l) p.r(x, y, 2, 16, c === 'i' ? '#d8f4ff' : C.c); if (!r) p.r(x + 14, y, 2, 16, C.d);
    if (!u) {
      if (c === 'i') p.r(x, y, 16, 3, '#ffffff').r(x, y + 3, 16, 1, '#c8efff');
      else if (th === 'wind') { p.r(x, y, 16, 5, C.t).r(x, y, 16, 2, C.tl); for (let i = 0; i < 4; i++) p.r(x + i * 4 + (h * 3 | 0), y + 5, 2, 1 + (i + tx) % 3, C.t); if (h > .8) p.r(x + 6, y - 3, 1, 3, C.t).r(x + 5, y - 5, 3, 3, h > .9 ? '#ff8fb0' : '#fff').r(x + 6, y - 4, 1, 1, '#ffd02e'); }
      else if (th === 'ice') { p.r(x, y, 16, 4, C.t); for (let i = 0; i < 4; i++) p.r(x + i * 4, y + 4, 3, 1 + (i * 7 + tx * 3) % 4, C.t); p.r(x, y + 3, 16, 1, '#cfeefc'); }
      else if (th === 'elec') { p.r(x, y, 16, 5, C.t).r(x, y, 16, 1, C.tl); for (let i = 0; i < 2; i++) p.poly([[x + i * 8, y + 5], [x + 4 + i * 8, y + 1], [x + 8 + i * 8, y + 1], [x + 4 + i * 8, y + 5]], '#2a2050'); }
      else if (th === 'tv') { p.r(x, y, 16, 4, C.t).r(x, y, 16, 1, C.tl).r(x, y + 4, 16, 2, C.d); p.r(x + 2, y + 2, 3, 1, '#8d93ad').r(x + 9, y + 2, 3, 1, '#8d93ad'); }
      else { p.r(x, y, 16, 5, C.t).r(x, y, 16, 2, C.tl).r(x, y + 5, 16, 1, C.d); if (th === 'sofa') for (let i = 0; i < 4; i++) p.r(x + i * 4 + 1, y + 3, 2, 1, C.a); else p.r(x + (h * 10 | 0), y + 3, 4, 1, '#b56a24'); }
    }
    if (c === 'J') p.r(x + 2, y, 12, 6, '#50556e').r(x + 2, y, 12, 1, '#cfd4e4').r(x + 4, y + 1, 8, 3, INK);
  } else if (c === '=') {
    const l = tile(tx - 1, ty) === '=', r = tile(tx + 1, ty) === '='; p.r(x, y, 16, 6, C.t).r(x, y, 16, 2, C.tl).r(x, y + 6, 16, 1, C.d).r(x, y + 5, 16, 1, C.a); if (!l) p.r(x, y, 1, 7, C.d); if (!r) p.r(x + 15, y, 1, 7, C.d); p.r(x + 7, y + 3, 2, 1, C.d);
  } else if (c === '^' || c === 'v') {
    for (let i = 0; i < 2; i++) { const a = x + i * 8; if (c === '^') p.poly([[a, y + 16], [a + 4, y + 2], [a + 8, y + 16]], '#8f96ae').poly([[a + 1, y + 16], [a + 4, y + 3], [a + 4, y + 16]], '#f4f6fc').r(a + 3, y + 2, 1, 3, '#ff6b5e'); else p.poly([[a, y], [a + 8, y], [a + 4, y + 14]], '#8f96ae'); }
  }
}
function chunk(i, th = G.L.th) {
  const L = G.L, store = th === L.th ? L.chunks : L.ct[th] = L.ct[th] || []; let c = store[i]; if (c) return c; c = mkCanvas(256, L.H * TS); const g = c.getContext('2d'), p = new Pen(g);
  for (let r = 0; r < L.H; r++) for (let k = 0; k < 16; k++) { const tx = i * 16 + k; if (tx >= L.W) continue; const ch = L.grid[r * L.W + tx]; if (ch !== '.') drawTile(p, th, ch, k * TS, r * TS, tx, r + L.r0); }
  return store[i] = c;
}
function drawWorld(g, cx, cy, vt = G.L.th) {
  const L = G.L, a = Math.max(0, Math.floor(cx / 256)), b = Math.min(Math.ceil(L.W / 16) - 1, Math.floor((cx + G.VW) / 256)), T = G.T;
  for (let i = a; i <= b; i++) g.drawImage(chunk(i, vt), i * 256 - cx, L.r0 * TS - cy);
  // 動く地形
  const p = new Pen(g), x0 = Math.floor(cx / TS), x1 = Math.floor((cx + G.VW) / TS), y0 = Math.floor(cy / TS), y1 = Math.floor((cy + G.VH) / TS), C = TH[vt];
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    const c = tile(tx, ty); if (c === '.' || c === '#' || c === 'i') continue; const x = tx * TS - cx, y = ty * TS - cy;
    if (c === '<' || c === '>') { const o = (Math.floor(T / 3) % 8) * (c === '>' ? 1 : -1); p.r(x, y, 16, 16, '#3a3f58').r(x, y, 16, 7, '#1d2036'); g.save(); g.beginPath(); g.rect(x, y, 16, 7); g.clip(); for (let i = -1; i < 3; i++) { const a = x + i * 8 + (o + 8) % 8; if (c === '>') p.poly([[a, y + 1], [a + 3, y + 1], [a + 6, y + 3.5], [a + 3, y + 6], [a, y + 6], [a + 3, y + 3.5]], '#ffb02e'); else p.poly([[a + 6, y + 1], [a + 3, y + 1], [a, y + 3.5], [a + 3, y + 6], [a + 6, y + 6], [a + 3, y + 3.5]], '#ffb02e'); } g.restore(); p.r(x, y, 16, 1, '#cfd4e4').r(x, y + 7, 16, 1, '#8a8fa6').e(x + 8, y + 12, 3, 3, '#8a8fa6').r(x + 7, y + 11, 2, 2, INK); }
    else if (c === 'I') p.r(x, y, 16, 16, '#5fb4ea').r(x + 1, y + 1, 14, 14, '#bfeaff').r(x + 1, y + 1, 14, 2, '#fff').r(x + 1, y + 1, 2, 14, '#fff').l(x + 5, y + 11, x + 11, y + 5, '#fff', 2).r(x + 3, y + 13, 12, 2, '#7fcdf2');
    else if (c === '*') p.r(x, y, 16, 16, '#8a5a2c').r(x + 1, y + 1, 14, 14, '#d79a50').r(x + 1, y + 1, 14, 2, '#f5c987').r(x + 3, y + 4, 10, 9, '#b87a38').l(x + 3, y + 12, x + 12, y + 4, '#f5c987', 2).r(x + 1, y + 13, 14, 2, '#8a5a2c');
    else if (c === '~' || c === '%') { const w = c === '~' ? Math.round(Math.sin(T * .06 + tx * .9) * 1.5) + 4 : 0; p.r(x, y + w, 16, 16 - w, '#f0561a'); if (c === '~') p.r(x, y + w, 16, 2, '#ffe07a').r(x, y + w + 2, 16, 2, '#ffa02e'); const h = (hash(tx, ty) * 80 + T * .4) % 80; if (h < 16) p.r(x + hash(ty, tx) * 11, y + 14 - h * .6, 3, 2, '#ffb84a'); }
    else if (c === '1' || c === '2' || c === '3') { const on = blinkOn(+c), k = blinkLeft(+c); if (on && !(k < 28 && (T >> 2) % 2)) p.r(x, y, 16, 16, '#2a2050').r(x + 1, y + 1, 14, 14, '#ffd02e').r(x + 1, y + 1, 14, 3, '#fff3a0').r(x + 1, y + 12, 14, 3, '#c28a0a').r(x + 5, y + 5, 6, 6, '#2a2050').r(x + 7, y + 6, 2, 4, '#ffd02e'); else { g.globalAlpha = .32; p.r(x, y, 16, 1, '#ffd02e').r(x, y + 15, 16, 1, '#ffd02e').r(x, y, 1, 16, '#ffd02e').r(x + 15, y, 1, 16, '#ffd02e'); g.globalAlpha = 1; } }
    else if (c === 'X' || c === 'w') {
      const on = rwOn(c), r = c === 'X'; if (on) { p.r(x, y, 16, 16, r ? '#7d0d22' : '#8d8672').r(x + 1, y + 1, 14, 14, r ? '#ee2c48' : '#fffaf0').r(x + 1, y + 1, 14, 3, r ? '#ff8d9a' : '#ffffff').r(x + 1, y + 12, 14, 3, r ? '#b3142e' : '#d6cdb8'); if (r) p.e(x + 8, y + 8, 3.5, 3.5, '#ffd93b'); else p.l(x + 4, y + 11, x + 11, y + 5, '#2f7fc4', 2); }
      else { g.globalAlpha = .55; const k = r ? '#ff6b80' : '#fff'; for (let i = 0; i < 16; i += 4) p.r(x + i, y, 2, 1, k).r(x + i + 2, y + 15, 2, 1, k).r(x, y + i, 1, 2, k).r(x + 15, y + i + 2, 1, 2, k); g.globalAlpha = 1; }
    }
    else if (c === 'D') { if (L.shut || G.doorA > 0) { const o = L.shut ? 16 : 0; p.r(x + 2, y, 12, 16, '#50556e').r(x + 3, y, 10, 16, '#8a8fa6').r(x + 3, y + 4, 10, 2, '#cfd4e4').r(x + 3, y + 11, 10, 2, '#cfd4e4').r(x + 12, y, 1, 16, '#50556e'); } }
    else if (c === 'S') { const e = G.springT && G.T - G.springT.t < 14 && G.springT.tx === tx; g.drawImage(FX.spring(e ? 1 : 0), x - 2, y - 2); }
    else if (c === 'u' || c === 'l' || c === 'r') { const s = hash(tx, ty * 3), k = (T * (c === 'u' ? 2.6 : 3) + s * 160) % 160; if (k < 18) { g.globalAlpha = .75; if (c === 'u') p.r(x + s * 15, y + 16 - k, 1, 9, '#fff'); else p.r(c === 'r' ? x + k - 6 : x + 16 - k, y + s * 15, 11, 1, '#fff'); g.globalAlpha = 1; } }
  }
}

/* ---------- 背景 ---------- */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function dither(w, h, stops) {
  const c = mkCanvas(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data, S = stops.map(s => [1, 3, 5].map(i => parseInt(s.substr(i, 2), 16)));
  for (let y = 0; y < h; y++) { const f = y / h * (S.length - 1) * 4; for (let x = 0; x < w; x++) { const b = (BAYER[(y & 3) * 4 + (x & 3)] + .5) / 16, q = Math.min((S.length - 1) * 4, Math.floor(f + b)) / 4, i = Math.min(S.length - 2, Math.floor(q)), t = q - i, o = (y * w + x) * 4; for (let k = 0; k < 3; k++) d[o + k] = lerp(S[i][k], S[i + 1][k], t); d[o + 3] = 255; } }
  g.putImageData(im, 0, 0); return c;
}
function layer(w, h, fn) { const c = mkCanvas(w, h), g = c.getContext('2d'); fn(new Pen(g), g, w, h); return c; }
const BW = 512, BH = 260, BGC = {};
const cloud = (p, x, y, s, c, l) => { for (const [a, b, r] of [[-20, 0, 12], [-6, -6, 16], [12, -3, 14], [26, 2, 9]]) p.e(x + a * s, y + b * s, r * s, r * s * .75, c); p.r(x - 30 * s, y + 2 * s, 64 * s, 8 * s, c); for (const [a, b, r] of [[-6, -9, 11], [12, -6, 9]]) p.e(x + a * s, y + b * s, r * s, r * s * .5, l); };
const BGS = {
  sofa: () => ({
    sky: dither(64, BH, ['#2b1420', '#4a2030', '#7a3438']),
    ls: [[.15, layer(BW, BH, p => { for (let i = 0; i < 4; i++) { const x = i * 128 + 64; p.e(x, 210, 78, 120, '#5a2834').e(x, 215, 72, 114, '#672f3a'); p.e(x, 175, 5, 4, '#3a1824'); for (let a = 0; a < 8; a++) p.l(x + Math.cos(a / 8 * TAU) * 8, 175 + Math.sin(a / 8 * TAU) * 7, x + Math.cos(a / 8 * TAU) * 22, 175 + Math.sin(a / 8 * TAU) * 18, '#542430'); } })],
    [.4, layer(BW, BH, p => {
      p.e(80, 215, 44, 44, '#8f8a96').e(80, 215, 39, 39, '#b5b0b8').e(80, 215, 33, 33, '#9d98a4'); p.e(80, 215, 10, 10, '#4a2030'); // 五十円玉
      for (const [x, y] of [[190, 235], [212, 228], [204, 244]]) p.e(x, y, 11, 10, '#d9b878').e(x - 3, y - 4, 7, 6, '#efdcaa').e(x + 5, y + 1, 6, 6, '#efdcaa').e(x, y + 4, 4, 3, '#a8702e'); // ポップコーン
      p.l(290, 246, 400, 176, '#c9912e', 11).l(290, 242, 398, 173, '#e5b84c', 4).poly([[396, 184], [391, 171], [418, 160]], '#e8cfa0').poly([[410, 169], [408, 164], [418, 160]], '#2b1420').l(283, 251, 291, 246, '#d86a7a', 11);
      p.e(465, 225, 24, 24, '#3f6d74').e(465, 225, 19, 19, '#4d8389').e(459, 219, 3, 3, '#2b1420').e(471, 219, 3, 3, '#2b1420').e(459, 231, 3, 3, '#2b1420').e(471, 231, 3, 3, '#2b1420'); // ボタン
    })]], light: '#ffd9a0'
  }),
  ice: () => ({
    sky: dither(64, BH, ['#0c2c56', '#1a5488', '#3c93bd', '#8fd4e8']),
    ls: [[.15, layer(BW, BH, p => { for (let i = 0; i < 4; i++) { const x = i * 128; p.r(x + 6, 40, 5, 220, '#174a7a').r(x + 116, 40, 5, 220, '#174a7a'); for (let k = 0; k < 4; k++) { const y = 84 + k * 52; p.r(x, y, 128, 5, '#174a7a').r(x, y, 128, 1, '#3a83b5'); for (let q = 0; q < 4; q++) { const h = 16 + hash(i * 9 + q, k) * 22, w = 15 + hash(k, i * 7 + q) * 8; p.r(x + 16 + q * 25, y - h, w, h, ['#1f5f93', '#24699e', '#1b5586'][(q + k + i) % 3]).r(x + 16 + q * 25, y - h, w, 2, '#4a97c4'); } } } })],
    [.4, layer(BW, BH, p => {
      const block = (x, y, w, h) => p.rr(x, y, w, h, '#5fb0d8', 4).rr(x + 2, y + 2, w - 4, h - 4, '#7cc6e6', 3).l(x + 8, y + 18, x + 22, y + 5, '#c8ecfa', 3);
      block(30, 170, 104, 90); p.e(80, 215, 30, 14, '#3f7fa8').poly([[104, 215], [124, 202], [124, 228]], '#3f7fa8').e(62, 211, 3, 3, '#dff6ff').l(76, 206, 76, 224, '#2f6a92'); // 魚
      block(210, 150, 58, 110); p.rr(224, 168, 30, 54, '#d8708c', 10).r(236, 222, 6, 24, '#cfa878').r(230, 176, 5, 34, '#f0a0b4'); // アイス
      block(350, 186, 120, 74); for (let i = 0; i < 9; i++) p.e(376 + (i % 5) * 17 + (i > 4 ? 8 : 0), 212 + (i > 4 ? 18 : 0), 7, 7, '#57a86a').e(374 + (i % 5) * 17 + (i > 4 ? 8 : 0), 210 + (i > 4 ? 18 : 0), 3, 3, '#9ad8a0'); // 豆
    })]], snow: 1
  }),
  fire: () => ({
    sky: dither(64, BH, ['#240a1c', '#5a1626', '#b03a1e', '#f59a34']),
    ls: [[.15, layer(BW, BH, p => { for (let i = 0; i < 8; i++) { const x = i * 64, h = 70 + hash(i, 5) * 70; p.r(x + 8, BH - h - 60, 18, h + 60, '#4a1428').r(x + 5, BH - h - 64, 24, 7, '#5f1c30').r(x + 34, BH - h, 28, h, '#411024'); p.r(x + 36, BH - h + 8, 6, 4, '#f59a34').r(x + 48, BH - h + 8, 6, 4, '#f59a34'); } })],
    [.4, layer(BW, BH, p => {
      for (let i = 0; i < 4; i++) { const x = i * 128 + 10; // かまど
        p.e(x + 48, 200, 46, 46, '#3a1020').r(x + 2, 200, 92, 60, '#3a1020').e(x + 48, 200, 40, 40, '#5a1c2c').r(x + 8, 200, 80, 60, '#5a1c2c'); p.e(x + 48, 214, 24, 24, '#2a0a18').r(x + 24, 214, 48, 28, '#2a0a18').e(x + 48, 220, 19, 18, '#ff8a2e').r(x + 29, 220, 38, 20, '#ff8a2e').e(x + 48, 230, 12, 14, '#ffd86b'); p.rr(x + 36, 226, 24, 13, '#8a3c18', 5).r(x + 40, 228, 16, 2, '#c9702e'); for (let k = 0; k < 7; k++) { const a = Math.PI + k / 6 * Math.PI; p.r(x + 48 + Math.cos(a) * 32 - 2, 206 + Math.sin(a) * 31, 5, 4, '#7a2c38'); } p.r(x + 100, 120, 10, 140, '#3a1020').r(x + 102, 120, 3, 140, '#6a2434'); }
    })]], ember: 1
  }),
  wind: () => ({
    sky: dither(64, BH, ['#2f9fe0', '#6cc7ee', '#bfeaf2', '#fdf3d0']),
    ls: [[.08, layer(BW, BH, p => { p.e(400, 62, 25, 25, '#fff3b0').e(400, 62, 20, 20, '#fffbe0'); cloud(p, 80, 70, 1.1, '#e2f5fa', '#ffffff'); cloud(p, 270, 112, .8, '#e2f5fa', '#ffffff'); cloud(p, 460, 140, 1, '#e2f5fa', '#ffffff'); })],
    [.2, layer(BW, BH, p => { let x = 0, i = 0; while (x < BW) { const w = 26 + hash(i, 2) * 30, h = 50 + hash(i, 8) * 78, c = ['#9fd6dc', '#8fcad3', '#addfe2'][i % 3]; p.r(x, BH - h, w, h, c).r(x, BH - h, w, 2, '#d5f2f2'); for (let a = 0; a < h / 12 - 1; a++) for (let b = 0; b < w / 9 - 1; b++) p.r(x + 4 + b * 9, BH - h + 8 + a * 12, 4, 5, '#76b8c6'); if (i % 3 === 0) p.r(x + 6, BH - h - 12, 14, 9, c).r(x + 7, BH - h - 3, 2, 3, c).r(x + 17, BH - h - 3, 2, 3, c); x += w; i++; } })],
    [.45, layer(BW, BH, p => { for (const x of [20, 280]) { p.r(x, 176, 3, 90, '#7a6a58').r(x + 150, 176, 3, 90, '#7a6a58').l(x, 180, x + 75, 188, '#5f5548').l(x + 75, 188, x + 150, 180, '#5f5548'); const cs = ['#ff8a6b', '#fff', '#ffd86b', '#7fc4ff', '#fff']; for (let i = 0; i < 5; i++) { const a = x + 14 + i * 26, y = 184 + Math.sin(i / 4 * Math.PI) * 4; if (i % 2) p.r(a, y, 20, 25, cs[i]).r(a + 17, y, 3, 25, mix(cs[i], '#5a6a80', .25)); else p.r(a, y, 18, 18, cs[i]).r(a - 4, y, 26, 7, cs[i]).r(a + 15, y + 6, 3, 12, mix(cs[i], '#5a6a80', .25)); } } cloud(p, 220, 250, 1.4, '#ffffff', '#ffffff'); cloud(p, 470, 254, 1.6, '#ffffff', '#ffffff'); })]]
  }),
  elec: () => ({
    sky: dither(64, BH, ['#120b30', '#2c1758', '#6a2c86', '#e0608c']),
    ls: [[.1, layer(BW, BH, p => { for (let i = 0; i < 70; i++) p.r(hash(i, 1) * BW, hash(i, 2) * 130, 1, 1, i % 5 ? '#a796ea' : '#fff'); p.e(110, 66, 24, 24, '#ffe9b0').e(102, 60, 5, 5, '#e8c98a').e(118, 74, 4, 4, '#e8c98a').e(116, 56, 3, 3, '#e8c98a'); for (const x of [40, 210, 380]) { p.l(x, 250, x + 24, 110, '#2a1850', 2).l(x + 48, 250, x + 24, 110, '#2a1850', 2); for (let k = 0; k < 6; k++) { const y = 130 + k * 20, w = (y - 110) / 140 * 24; p.l(x + 24 - w, y, x + 24 + w + 3, y + 20, '#2a1850').l(x + 24 + w, y, x + 24 - w - 3, y + 20, '#2a1850'); } p.r(x - 6, 124, 60, 2, '#2a1850').r(x + 2, 140, 44, 2, '#2a1850'); for (let q = 0; q < 18; q++) p.r(x + 54 + q * 7, 124 + Math.sin(q / 17 * Math.PI) * 12, 7, 1, '#2a1850'); } })],
    [.4, layer(BW, BH, p => { for (const x of [50, 220, 390]) { p.r(x - 22, 226, 60, 40, '#241446').r(x - 22, 226, 60, 2, '#5a3a94'); for (let k = 0; k < 7; k++) p.r(x - 8 + k, 214 - k * 10, 32 - k * 2, 6, k % 2 ? '#3a2470' : '#4d3390').r(x - 8 + k, 214 - k * 10, 32 - k * 2, 1, '#8464c8'); p.e(x + 8, 140, 15, 11, '#6d5cb0').e(x + 5, 137, 8, 5, '#a796ea'); p.r(x + 60, 200, 40, 60, '#2a1850'); for (let k = 0; k < 6; k++) p.r(x + 65 + (k % 3) * 10, 208 + (k / 3 | 0) * 14, 6, 6, ['#7dffb0', '#ffd02e', '#ff6b8e'][k % 3]); } })]], bolt: 1
  }),
  yu: () => ({
    sky: dither(64, BH, ['#1c4a63', '#3f8796', '#9ed3cc', '#f3ead0']),
    ls: [[.12, layer(BW, BH, p => { // 銭湯の富士山のペンキ絵
      p.r(0, 60, BW, 150, '#6fb7c9').r(0, 60, BW, 4, '#2d6a7c'); for (const x of [40, 296]) { p.poly([[x, 190], [x + 78, 92], [x + 108, 92], [x + 186, 190]], '#3d6fa8').poly([[x + 57, 118], [x + 78, 92], [x + 108, 92], [x + 129, 118], [x + 112, 112], [x + 100, 122], [x + 90, 111], [x + 76, 122]], '#ffffff'); p.e(x + 205, 96, 11, 11, '#f0785a'); } cloud(p, 20, 112, .7, '#d8f0ee', '#fff'); cloud(p, 262, 128, .8, '#d8f0ee', '#fff'); cloud(p, 470, 110, .6, '#d8f0ee', '#fff'); for (let x = 0; x < BW; x += 16) p.e(x + 8, 192, 9, 5, '#4c93b0').r(x, 193, 16, 17, '#4c93b0').r(x + 4, 188, 7, 1, '#d8f0ee'); p.r(0, 208, BW, 52, '#8cc7be'); for (let x = 0; x < BW; x += 14) p.r(x, 208, 1, 52, '#6fada8'); for (let y = 208; y < 260; y += 13) p.r(0, y, BW, 1, '#6fada8');
    })], [.4, layer(BW, BH, p => { for (let i = 0; i < 4; i++) { const x = i * 128 + 18; p.r(x, 176, 6, 84, '#c9d4d8').r(x, 176, 2, 84, '#fff').r(x - 8, 170, 22, 8, '#c9d4d8').e(x + 3, 170, 4, 4, '#e2473b'); p.e(x + 62, 247, 21, 13, '#d79a50').r(x + 41, 238, 42, 9, '#e8b874').r(x + 41, 244, 42, 2, '#8a5a2c').r(x + 49, 226, 26, 10, i % 2 ? '#f2c230' : '#f2e2c0').r(x + 49, 226, 26, 2, '#fff'); } })]], steam: 1
  }),
  kou: () => ({
    sky: dither(64, BH, ['#24060f', '#4a0e1e', '#7a1a2c']),
    ls: [[.12, layer(BW, BH, p => { for (let i = 0; i < 16; i++) { const x = i * 32; p.r(x, 0, 32, BH, '#5a1222').r(x + 5, 0, 9, BH, '#6d182b').r(x + 25, 0, 7, BH, '#430b18'); } for (let i = 0; i < 8; i++) { const x = i * 64; p.e(x + 32, 24, 36, 22, '#7c1f33').e(x + 32, 18, 36, 20, '#5a1222').r(x, 44, 3, 12, '#c9962e').r(x - 1, 55, 5, 6, '#f2c14a'); } })],
    [.4, layer(BW, BH, p => { for (const x of [36, 164, 292, 420]) { p.r(x + 14, 60, 2, 34, '#2a0a12').e(x + 15, 112, 15, 19, '#a81c30').r(x + 6, 92, 18, 4, '#1c1016').r(x + 6, 129, 18, 4, '#1c1016'); for (let k = 0; k < 4; k++) p.r(x + 1, 101 + k * 7, 28, 1, '#7a1022'); p.e(x + 11, 110, 5, 9, '#e0506a'); } for (let i = 0; i < 4; i++) { const x = i * 128 + 70; p.r(x, 206, 40, 54, '#1f1820').r(x + 2, 208, 36, 50, '#332a38').e(x + 20, 222, 9, 9, '#1a141c').e(x + 20, 222, 5, 5, '#6a5f74').e(x + 20, 244, 12, 12, '#1a141c').e(x + 20, 244, 7, 7, '#6a5f74'); } })]], spot: 1
  }),
  vhs: () => ({
    sky: dither(64, BH, ['#0c1a1c', '#14302f', '#22504a']),
    ls: [[.12, layer(BW, BH, p => { const C = ['#7a3a34', '#3c5f78', '#80702e', '#3f6a45', '#6a4470', '#5a5a5a']; for (let k = 0; k < 5; k++) { const y = 30 + k * 48; for (let i = 0; i < 64; i++) { const h = 30 + hash(i, k) * 6, c = C[Math.floor(hash(k, i) * 6)]; if (hash(i, k + 9) < .1) continue; p.r(i * 8, y + 38 - h, 7, h, c).r(i * 8 + 1, y + 42 - h, 5, 8, mix(c, '#ffffff', .45)); } p.r(0, y + 38, BW, 5, '#2e2316').r(0, y + 38, BW, 1, '#5e4a30'); } p.r(0, 0, BW, BH, 'rgba(10,30,30,.42)'); })],
    [.4, layer(BW, BH, p => { for (const x of [20, 276]) { p.r(x, 128, 6, 132, '#1b140c').r(x + 110, 128, 6, 132, '#1b140c'); for (let k = 0; k < 3; k++) { p.r(x, 158 + k * 40, 116, 5, '#2b2013'); for (let i = 0; i < 6; i++) if (hash(i + x, k) < .7) p.rr(x + 9 + i * 17, 138 + k * 40, 14, 20, '#14110f', 1).r(x + 11 + i * 17, 141 + k * 40, 10, 6, ['#b8903a', '#5a9a8c', '#b0604e'][(i + k) % 3]); } } for (const x of [190, 440]) p.rr(x, 188, 50, 40, '#17120d', 3).rr(x + 5, 193, 32, 28, '#2f6a66', 3).r(x + 40, 197, 5, 3, '#c94a3a').r(x + 10, 228, 5, 32, '#17120d').r(x + 34, 228, 5, 32, '#17120d').r(x + 9, 197, 10, 2, '#7dd6c0'); })]]
  }),
  tv: () => ({
    sky: dither(64, BH, ['#0b0920', '#1c1440', '#3a2468', '#6a3a8c']),
    ls: [[.12, layer(BW, BH, p => { const B = ['#d8d8d8', '#d6c432', '#2fb4c8', '#38ab4d', '#b63aa8', '#c4322c', '#2a3fae']; for (let i = 0; i < 9; i++) for (let k = 0; k < 4; k++) { const x = i * 57 + (k % 2) * 14 - 8, y = 34 + k * 56; p.rr(x, y, 50, 42, '#17112e', 3).rr(x + 4, y + 4, 42, 32, '#2c2350', 3); const q = hash(i, k); if (q < .3) B.forEach((c, j) => p.r(x + 4 + j * 6, y + 5, 6, 30, mix(c, '#1c1440', .5))); else if (q < .6) for (let s = 0; s < 120; s++) p.r(x + 5 + hash(s, i) * 39, y + 5 + hash(k, s) * 29, 2, 1, s % 2 ? '#5a4f88' : '#453a70'); else if (q < .75) p.e(x + 18, y + 18, 5, 5, '#7a4a9c').e(x + 33, y + 18, 5, 5, '#7a4a9c'); } })],
    [.4, layer(BW, BH, p => { for (const x of [90, 346]) { p.l(x, 260, x + 36, 20, '#120e28', 4).l(x + 76, 260, x + 40, 20, '#120e28', 4); for (let k = 0; k < 9; k++) { const y = 44 + k * 26, w = (y - 20) / 240 * 38; p.l(x + 38 - w, y, x + 38 + w + 4, y + 26, '#120e28', 2).l(x + 38 + w, y, x + 38 - w - 4, y + 26, '#120e28', 2).r(x + 38 - w, y, w * 2, 2, '#120e28'); } p.e(x + 38, 92, 26, 6, '#120e28').r(x + 14, 88, 48, 4, '#d8372f').e(x + 38, 18, 4, 4, '#ff4d4d'); } })]], stat: 1
  })
};
function drawBG(g, th, cx, cy, VW, VH, T) {
  const B = BGC[th] || (BGC[th] = BGS[th]()), y0 = VH - BH, yo = clamp(-cy * .06, -10, 24);
  for (let x = 0; x < VW; x += 64) g.drawImage(B.sky, 0, 0, 64, BH, x, 0, 64, VH);
  B.ls.forEach(([f, c], i) => { let x = -((cx * f) % BW); if (x > 0) x -= BW; const y = Math.round(y0 + yo * (i + 1) * .5); for (; x < VW; x += BW) g.drawImage(c, Math.round(x), y); });
  const p = new Pen(g);
  if (B.light) { g.globalAlpha = .1; p.poly([[VW * .3, 0], [VW * .52, 0], [VW * .3, VH], [VW * -.1, VH]], B.light); g.globalAlpha = .5; for (let i = 0; i < 14; i++) p.r((hash(i, 3) * VW + T * .1 * (1 + i % 3) - cx * .3 % VW + VW * 3) % VW, (hash(i, 7) * VH + Math.sin(T * .01 + i) * 10 + VH) % VH, 1, 1, '#ffd9a0'); g.globalAlpha = 1; }
  if (B.snow) for (let i = 0; i < 26; i++) { const s = 1 + i % 2; p.r(((hash(i, 3) * VW - T * .25 * s - cx * .5) % VW + VW) % VW, (hash(i, 9) * VH + T * .4 * s) % VH, s, s, '#e8f8ff'); }
  if (B.steam) for (let i = 0; i < 9; i++) { const k = (T * .0022 + hash(i, 4)) % 1; g.globalAlpha = .16 * Math.sin(k * Math.PI); const x = ((hash(i, 3) * VW * 1.3 - cx * .3) % (VW + 60) + VW + 60) % (VW + 60) - 30; p.e(x + Math.sin(T * .01 + i) * 10, VH - k * VH, 20 + i % 3 * 7, 11 + i % 3 * 3, '#fff'); g.globalAlpha = 1; }
  if (B.spot) for (let i = 0; i < 2; i++) { const a = Math.sin(T * .011 + i * 2.4) * .5, x = VW * (.25 + i * .5); g.globalAlpha = .13; p.poly([[x - 3, 0], [x + 3, 0], [x + Math.sin(a) * VH + 32, VH], [x + Math.sin(a) * VH - 32, VH]], i ? '#ffd0d8' : '#fff3c0'); g.globalAlpha = 1; }
  if (B.ember) for (let i = 0; i < 22; i++) { const s = 1 + i % 2; p.r(((hash(i, 3) * VW + Math.sin(T * .02 + i) * 14 - cx * .5) % VW + VW) % VW, VH - (hash(i, 9) * VH + T * .5 * s) % VH, s, s, i % 3 ? '#ffb02e' : '#ff6a2b'); }
  if (B.bolt) { const k = Math.floor(T / 9); if (hash(k, 1) < .22) { const q = [58, 228, 398][Math.floor(hash(k, 2) * 3)], x = ((q - cx * .4) % BW + BW) % BW; bolt(g, x, y0 + yo + 140, x + (hash(k, 3) - .5) * 110, y0 + yo + 70 + hash(k, 4) * 60, '#e6d8ff', k); } }
  if (th === 'wind') for (const [q, h, r] of [[150, 118, 26], [330, 96, 20], [470, 128, 30]]) { const x = ((q - cx * .2) % BW + BW) % BW - 30, y = VH - h; p.r(x - 1, y, 3, h, '#f7fbf5'); for (let i = 0; i < 3; i++) { const a = T * .03 + i * TAU / 3 + q; p.l(x, y, x + Math.cos(a) * r, y + Math.sin(a) * r, '#fff', 2); } p.e(x + .5, y, 2.5, 2.5, '#d8e6e2'); }
}
function bolt(g, x0, y0, x1, y1, c, seed = 0, t = 1) { const n = Math.max(3, Math.hypot(x1 - x0, y1 - y0) / 9 | 0), p = new Pen(g); let a = x0, b = y0; for (let i = 1; i <= n; i++) { const k = i / n, j = i === n ? 0 : 7, u = lerp(x0, x1, k) + (hash(i, seed) - .5) * j * 2, v = lerp(y0, y1, k) + (hash(seed, i) - .5) * j * 2; p.l(a, b, u, v, c, t); a = u; b = v; } }

/* ---------- 湯 ---------- */
function drawWater(g, cx, cy) {
  const L = G.L, p = new Pen(g), T = G.T; L.segs.forEach((s, i) => {
    const wy = waterY(s); if (wy === null) return; const x0 = Math.max(0, s.x * TS - cx), x1 = Math.min(G.VW, (s.x + s.w) * TS - cx); if (x1 <= x0) return; const y = Math.round(wy - cy), bot = Math.min(G.VH, (s.y + s.h) * TS - cy); if (y >= bot) return;
    const Y = Math.max(0, y); g.globalAlpha = .3; p.r(x0, Y, x1 - x0, bot - Y, '#2f9fd0'); g.globalAlpha = .75; if (y > -4) for (let x = Math.floor(x0 / 4) * 4; x < x1; x += 4) { const q = Math.round(Math.sin(T * .06 + (x + cx) * .05) * 1.5); p.r(Math.max(x, x0), y + q, 4, 2, '#eafcff').r(Math.max(x, x0), y + q + 2, 4, 1, '#8fdcf0'); } g.globalAlpha = 1;
    for (let k = 0; k < 10; k++) { const u = (T * .006 * (1 + k % 3 * .3) + hash(k, 5)) % 1, bx = s.x * TS + hash(k, i) * s.w * TS - cx, by = bot - u * (bot - y); if (by > Y + 4 && bx > x0 && bx < x1 - 3) p.r(bx + Math.sin(T * .05 + k) * 3, by, 2, 2, '#d8f6ff'); }
    // となりに湯がないところは 湯の幕でくぎる
    for (const [n, x] of [[L.segs[i - 1], s.x * TS - cx], [L.segs[i + 1], (s.x + s.w) * TS - cx]]) { if (!n || s.arena || x < -8 || x > G.VW + 8) continue; const ny = waterY(n), a = Y, b = Math.min(bot, ny === null ? bot : ny - cy); for (let q = a; q < b; q += 4) { const o = (q + T * 3 >> 2) % 5; const sx = Math.round(x) - 4 + (o > 2 ? 1 : 0); const ty = Math.floor((q + cy) / TS), tx = n === L.segs[i - 1] ? s.x : s.x + s.w - 1; if (solid(tx, ty)) continue; g.globalAlpha = .6; p.r(sx, q, 8, 4, o === 1 ? '#fff' : '#a8e6f4'); } g.globalAlpha = 1; }
  });
}
/* 一時停止の表示 */
function drawStill(g, vw, vh) {
  const p = new Pen(g); if (G.still) { g.globalAlpha = .26; p.r(0, 0, vw, vh, '#16323a'); g.globalAlpha = .35; for (let i = 0; i < 3; i++) p.r(0, (hash(i, 7) * vh + i * 31) % vh, vw, 1 + i % 2, '#fff'); g.globalAlpha = 1; p.r(9, 33, 6, 16, INK).r(18, 33, 6, 16, INK).r(10, 34, 4, 14, '#fff').r(19, 34, 4, 14, '#fff'); }
  else p.poly([[9, 32], [24, 41], [9, 50]], INK).poly([[11, 35], [21, 41], [11, 47]], '#7dff8a');
}
