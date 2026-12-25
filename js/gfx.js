'use strict';
/* ============================================================
   gfx.js  ドット絵エンジンと全スプライト
   画像ファイルは使わず、すべてコードで描いてキャッシュする
   ============================================================ */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const rndi = (a, b) => Math.floor(rnd(a, b + 1));
const sgn = v => v < 0 ? -1 : 1;
const pick = a => a[Math.floor(Math.random() * a.length)];
const INK = '#1a1626';

function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; }
function mix(a, b, t) {
  const p = s => [1, 3, 5].map(i => parseInt(s.substr(i, 2), 16)), A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(lerp(v, B[i], t)).toString(16).padStart(2, '0')).join('');
}
const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 15), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/* ---- ドット用ペン ---- */
class Pen {
  constructor(g) { this.g = g; }
  r(x, y, w, h, c) { this.g.fillStyle = c; this.g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); return this; }
  rr(x, y, w, h, c, k = 1) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h); this.g.fillStyle = c;
    for (let i = 0; i < h; i++) { const d = Math.max(0, k - Math.min(i, h - 1 - i)); this.g.fillRect(x + d, y + i, w - d * 2, 1); }
    return this;
  }
  e(cx, cy, rx, ry, c) {
    this.g.fillStyle = c;
    for (let y = Math.floor(cy - ry); y < cy + ry; y++) {
      const d = (y + .5 - cy) / ry; if (Math.abs(d) >= 1) continue;
      const hw = rx * Math.sqrt(1 - d * d), a = Math.round(cx - hw), b = Math.round(cx + hw);
      if (b > a) this.g.fillRect(a, y, b - a, 1);
    }
    return this;
  }
  l(x0, y0, x1, y1, c, t = 1) {
    this.g.fillStyle = c; const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1), o = (t - 1) / 2;
    for (let i = 0; i <= n; i++) this.g.fillRect(Math.round(x0 + (x1 - x0) * i / n - o), Math.round(y0 + (y1 - y0) * i / n - o), t, t);
    return this;
  }
  poly(pts, c) {
    this.g.fillStyle = c; let a = 1e9, b = -1e9; for (const p of pts) { a = Math.min(a, p[1]); b = Math.max(b, p[1]); }
    for (let y = Math.floor(a); y < b; y++) {
      const xs = [], yy = y + .5;
      for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; if ((p[1] <= yy) !== (q[1] <= yy)) xs.push(p[0] + (yy - p[1]) / (q[1] - p[1]) * (q[0] - p[0])); }
      xs.sort((m, n) => m - n);
      for (let i = 0; i + 1 < xs.length; i += 2) { const s = Math.round(xs[i]), e = Math.round(xs[i + 1]); if (e > s) this.g.fillRect(s, y, e - s, 1); }
    }
    return this;
  }
}
function outline(c, col) {
  const g = c.getContext('2d'), w = c.width, h = c.height, im = g.getImageData(0, 0, w, h), d = im.data, src = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) src[i] = d[i * 4 + 3] > 40 ? 1 : 0;
  g.fillStyle = col;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (src[y * w + x]) continue;
    if ((x && src[y * w + x - 1]) || (x < w - 1 && src[y * w + x + 1]) || (y && src[(y - 1) * w + x]) || (y < h - 1 && src[(y + 1) * w + x])) g.fillRect(x, y, 1, 1);
  }
}
function sprite(w, h, fn, ol = INK) { const c = mkCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); fn(new Pen(g), g); if (ol) outline(c, ol); return c; }
const SC = new Map();
function spr(key, w, h, fn, ol) { let s = SC.get(key); if (!s) { s = sprite(w, h, fn, ol); s.key = key; SC.set(key, s); } return s; }
function tinted(s, col, a) {
  const k = 'tint' + col + a; if (s[k]) return s[k];
  const c = mkCanvas(s.width, s.height), g = c.getContext('2d'); g.drawImage(s, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = a; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
  return s[k] = c;
}
/* 足元中央(x,y)を基準に描画。mode: 'w' 白フラッシュ / 'i' 氷結 */
function put(g, s, x, y, flip, mode, ax = .5, ay = 1) {
  if (mode === 'w') s = tinted(s, '#ffffff', 1); else if (mode === 'i') s = tinted(s, '#7fd6ff', .6); else if (mode === 'r') s = tinted(s, '#ff3020', .45);
  const px = Math.round(x), py = Math.round(y - s.height * ay);
  if (flip) { g.save(); g.translate(px, py); g.scale(-1, 1); g.drawImage(s, -Math.round(s.width * (1 - ax)), 0); g.restore(); }
  else g.drawImage(s, px - Math.round(s.width * ax), py);
}

/* ---- 小型ビットマップ文字 (HUD用) ---- */
const FONT = {};
('0:757-555-7|1:262-227|2:71747|3:71717|4:55711|5:74717|6:74757|7:71122|8:75757|9:75717|/:11244|x:00525|%:51245|::02020|-:00700|+:02720|.:00002|!:22202|A:25755|B:65656|C:34443|D:65556|E:74647|F:74644|G:34553|H:55755|I:72227|J:11152|K:55655|L:44447|M:57755|N:65555|O:25552|P:65644|Q:25573|R:65655|S:34216|T:72222|U:55557|V:55522|W:55775|X:55255|Y:55222|Z:71247').split('|').forEach(s => {
  const k = s[0], v = s.slice(2); FONT[k] = v;
});
FONT['0'] = '75557'; FONT['1'] = '26227'; FONT[':'] = '02020';
function text(g, s, x, y, c, sc = 1, sh = INK) {
  s = String(s).toUpperCase();
  for (const [ox, oy, col] of sh ? [[1, 0, sh], [-1, 0, sh], [0, 1, sh], [0, -1, sh], [1, 1, sh], [0, 0, c]] : [[0, 0, c]]) {
    g.fillStyle = col; let px = x + ox * sc;
    for (const ch of s) { const f = FONT[ch]; if (f) for (let r = 0; r < 5; r++) { const b = +f[r]; for (let i = 0; i < 3; i++) if (b & (4 >> i)) g.fillRect(px + i * sc, y + (r + oy) * sc, sc, sc); } px += 4 * sc; }
  }
}
const textW = (s, sc = 1) => String(s).length * 4 * sc - sc;

/* ============================================================ 主人公リモ */
const PAL = {
  n: { M: '#ff6a2b', D: '#c43d17', L: '#ffb072' },
  ice: { M: '#2f8dff', D: '#1a55bd', L: '#9ad4ff' },
  fire: { M: '#e8223c', D: '#9b1030', L: '#ff8d7a' },
  wind: { M: '#1fae5b', D: '#0f7040', L: '#93eda4' },
  elec: { M: '#f6bd12', D: '#b3780a', L: '#fff08a' },
  gold: { M: '#f3b51d', D: '#a8690a', L: '#fff3a0' }
};
const HW = 44, HH = 40, HX = 18, HY = 38; // 足元中央
function heroArt(p, o, C, body) {
  const W = body || '#fff6e2', WS = body ? mix(body, '#7a5a10', .35) : '#d9cdb8', S = '#7f86a0', SD = '#525874', V = '#172042', E = '#7df4ff';
  const { M, D, L } = C;
  const boot = (x, y, r = 0) => { if (r) { p.rr(x - 2, y - 6, 4, 7, M, 1).r(x + 1, y - 6, 1, 6, L); } else { p.rr(x - 3, y - 5, 7, 5, M, 1).r(x - 2, y - 5, 4, 1, L).r(x - 3, y - 1, 7, 1, D); } };
  const leg = (hx, hy, f) => { const kx = (hx + f[0]) / 2 + (f[2] || 0), ky = (hy + f[1] - 3) / 2; p.l(hx, hy, kx, ky, S, 3).l(kx, ky, f[0], f[1] - 3, S, 3); boot(f[0], f[1], f[3]); };
  const arm = (sx, sy, hx, hy, dark) => { p.l(sx, sy, hx, hy, dark ? SD : S, 3); p.rr(hx - 2, hy - 2, 5, 5, dark ? D : M, 1); if (!dark) p.r(hx - 1, hy - 2, 2, 1, L); };
  const t = o.t, h = o.h;
  if (o.slide) { // スライディング: 低姿勢
    p.l(20, 33, 33, 34, S, 3); boot(36, 37, 1); p.l(19, 34, 28, 36, SD, 3); boot(30, 38);
    p.rr(13, 27, 10, 8, W, 2).r(13, 33, 9, 2, WS);
    head(p, 5, 23, true); arm(18, 30, 25, 29);
    return;
  }
  if (o.back) arm(t[0] + 2, t[1] + 2, o.back[0], o.back[1], true);
  leg(t[0] + 2, t[1] + 7, o.b); leg(t[0] + 6, t[1] + 7, o.f);
  // 胴体 = リモコン本体
  p.rr(t[0], t[1], 10, 9, W, 1).r(t[0], t[1] + 1, 2, 7, WS).r(t[0] + 1, t[1] + 7, 8, 1, WS);
  const bx = t[0] + 4, by = t[1] + 3; p.r(bx, by, 2, 1, '#2f8dff').r(bx + 3, by, 2, 1, '#e8223c').r(bx, by + 2, 2, 1, '#1fae5b').r(bx + 3, by + 2, 2, 1, '#f6bd12');
  head(p, h[0], h[1]);
  if (o.shoot) { const y = t[1] + 3; p.l(t[0] + 5, y, t[0] + 9, y, S, 3); p.rr(t[0] + 9, y - 3, 8, 7, M, 1).r(t[0] + 10, y - 3, 6, 1, L).r(t[0] + 10, y + 2, 6, 1, D).r(t[0] + 16, y - 1, 2, 3, V).r(t[0] + 17, y, 1, 1, '#ff5a5a'); }
  else if (o.arm) arm(t[0] + 5, t[1] + 2, o.arm[0], o.arm[1]);
  function head(p, x, y, low) {
    if (low) { p.l(x + 1, y + 2, x - 3, y, SD); p.r(x - 4, y - 1, 2, 2, '#ff4d4d'); }
    else { p.l(x + 4, y, x + 2, y - 4, SD); p.r(x + 1, y - 6, 3, 3, '#ff4d4d').r(x + 1, y - 6, 1, 1, '#ffc2b8'); }
    p.rr(x, y, 17, 12, W, 2).r(x + 1, y + 9, 14, 2, WS);
    p.rr(x, y, 17, 5, M, 2).r(x + 3, y, 11, 1, L).r(x, y + 4, 17, 1, D);
    p.rr(x + 6, y + 3, 11, 7, V, 1).r(x + 7, y + 3, 8, 1, '#3a4a80');
    if (o.eye === 'x') { p.r(x + 9, y + 5, 1, 1, E).r(x + 10, y + 6, 1, 1, E).r(x + 9, y + 7, 1, 1, E).r(x + 14, y + 5, 1, 1, E).r(x + 13, y + 6, 1, 1, E).r(x + 14, y + 7, 1, 1, E); }
    else if (o.eye === '-') p.r(x + 8, y + 7, 3, 1, E).r(x + 13, y + 7, 3, 1, E);
    else if (o.eye === '^') p.r(x + 8, y + 7, 1, 1, E).r(x + 9, y + 6, 1, 1, E).r(x + 10, y + 7, 1, 1, E).r(x + 13, y + 7, 1, 1, E).r(x + 14, y + 6, 1, 1, E).r(x + 15, y + 7, 1, 1, E);
    else p.r(x + 9, y + 5, 2, 4, E).r(x + 13, y + 5, 2, 4, E).r(x + 9, y + 5, 1, 1, '#fff').r(x + 13, y + 5, 1, 1, '#fff');
    p.e(x + 3, y + 7, 3, 3, D).e(x + 3, y + 7, 2, 2, L);
  }
}
const HP = {
  idle0: { h: [9, 11], t: [13, 22], b: [14, 38], f: [22, 38], arm: [23, 29], back: [12, 29] },
  idle1: { h: [9, 12], t: [13, 23], b: [14, 38], f: [22, 38], arm: [23, 30], back: [12, 30] },
  blink: { h: [9, 11], t: [13, 22], b: [14, 38], f: [22, 38], arm: [23, 29], back: [12, 29], eye: '-' },
  jump: { h: [10, 9], t: [13, 20], b: [12, 36, -1, 0], f: [24, 32, 2], arm: [25, 21], back: [10, 20] },
  fall: { h: [10, 10], t: [13, 20], b: [11, 34, 1], f: [22, 37], arm: [25, 18], back: [9, 18] },
  wall: { h: [8, 10], t: [11, 21], b: [13, 37, 2], f: [20, 32, 0], arm: [25, 22], back: [8, 25] },
  hurt: { h: [6, 11], t: [12, 21], b: [13, 37, 2], f: [25, 35, 1], arm: [24, 20], back: [8, 21], eye: 'x' },
  win: { h: [9, 10], t: [13, 22], b: [13, 38], f: [23, 38], arm: [26, 13], back: [11, 29], eye: '^' },
  slide: { slide: 1 }, slide2: { slide: 1 }
};
for (let i = 0; i < 8; i++) {
  const a = i / 8 * TAU, fx = q => 18 + Math.cos(q) * 7, fy = q => 38 - Math.max(0, -Math.sin(q)) * 6, bob = Math.round(Math.abs(Math.sin(a)) * 1.6);
  HP['run' + i] = { h: [11, 11 - bob], t: [13, 22 - bob], f: [fx(a), fy(a), 1.5], b: [fx(a + Math.PI), fy(a + Math.PI), 1.5], arm: [18 - Math.cos(a) * 6, 27 - bob - Math.max(0, -Math.cos(a)) * 2], back: [18 + Math.cos(a) * 6, 27 - bob] };
}
function heroSprite(pose, pal, shoot, gold) {
  return spr('hero_' + pose + pal + (shoot ? 1 : 0) + (gold ? 'g' : ''), HW, HH, p => heroArt(p, Object.assign({}, HP[pose], { shoot }), PAL[pal], gold ? '#ffd54a' : null));
}
const drawHero = (g, x, y, dir, pose, pal, shoot, mode, gold) => put(g, heroSprite(pose, pal, shoot, gold), x, y + 2, dir < 0, mode, HX / HW, 1);

/* ============================================================ ザコ敵 (右向きが基本) */
const EYE = (p, x, y, c = '#fff', a = 0) => { p.r(x, y, 3, 4, c).r(x + 1, y + 1, 2, 2, INK); if (a) p.l(x - 1, y - 1, x + 2, y + (a > 0 ? 1 : -1), INK); };
const ES = {
  battery: f => spr('bat' + f, 20, 24, p => {
    const s = [0, 2, 0, -2][f];
    p.r(5 + s, 19, 4, 4, '#4a4f6a').r(11 - s, 19, 4, 4, '#4a4f6a');
    p.rr(3, 4, 14, 16, '#2b2f4a', 1).r(3, 4, 14, 6, '#e08a3c').r(4, 4, 3, 6, '#ffc477').r(14, 4, 2, 6, '#b05f20').r(4, 11, 2, 8, '#4a5078').r(7, 2, 6, 2, '#c9cede');
    EYE(p, 8, 11); EYE(p, 13, 11); p.r(9, 17, 6, 1, '#ff6b5e').r(8, 10, 3, 1, INK).r(13, 10, 3, 1, INK);
  }),
  plug: f => spr('plug' + f, 26, 26, p => {
    const y = [8, 12, 4][f];
    if (f === 2) { p.l(12, 15, 8, 20, '#3b3f58', 2).l(8, 20, 13, 23, '#3b3f58', 2); } else { p.r(6, 22, 12, 2, '#3b3f58').r(5, 20, 14, 2, '#555b7a'); }
    p.rr(4, y, 16, 11, '#f0ead8', 2).r(5, y + 8, 14, 2, '#c5bca4').r(6, y + 1, 11, 1, '#fff');
    p.r(19, y + 2, 5, 2, '#d4a62a').r(19, y + 7, 5, 2, '#d4a62a').r(19, y + 2, 5, 1, '#ffe58a').r(19, y + 7, 5, 1, '#ffe58a');
    EYE(p, 9, y + 3, '#fff', 1); EYE(p, 14, y + 3, '#fff', 1);
  }),
  bulb: f => spr('bulb' + f, 26, 28, p => {
    const w = f ? 11 : 6; p.r(13 - w, 2, w * 2, 2, '#c9cede').r(12, 3, 2, 4, '#7a80a0');
    p.rr(9, 6, 8, 6, '#8d93ad', 1).r(9, 8, 8, 1, '#5a6080').r(9, 10, 8, 1, '#5a6080');
    p.e(13, 18, 8, 8, '#ffd93b').e(12, 17, 6, 6, '#fff3a0').e(13, 19, 6, 5, '#ffe667');
    p.r(9, 16, 3, 4, INK).r(15, 16, 3, 4, INK).r(10, 16, 1, 2, '#fff').r(16, 16, 1, 2, '#fff').l(8, 14, 11, 15, INK).l(18, 14, 15, 15, INK).r(11, 22, 5, 1, '#c4541a');
  }),
  cooker: f => spr('cook' + f, 28, 28, p => {
    const o = f ? 7 : 0;
    p.r(6, 25, 5, 2, '#4a4f6a').r(17, 25, 5, 2, '#4a4f6a');
    if (f) { p.rr(4, 13, 20, 7, '#2a1c2e', 1).e(14, 14, 9, 4, '#fffaf0'); EYE(p, 9, 14); EYE(p, 16, 14); }
    p.rr(3, 18, 22, 8, '#f7f1e4', 2).r(4, 24, 20, 1, '#c9bfae').r(3, 19, 22, 2, '#e2473b').r(11, 21, 6, 3, '#37405f').r(12, 22, 2, 1, '#7dffb0');
    const y = 10 - o + (f ? 1 : 3); p.rr(3, y, 22, 6 + (f ? 0 : 3), '#f7f1e4', 3).r(7, y, 12, 1, '#fff').r(4, y + 5 + (f ? 0 : 3), 20, 1, '#c9bfae').rr(11, y - 3, 6, 4, '#e2473b', 1);
    if (!f) p.r(8, 17, 4, 1, INK).r(16, 17, 4, 1, INK);
  }),
  dryer: f => spr('dry' + f, 30, 26, p => {
    p.r(8, 20, 9, 5, '#4a4f6a').r(6, 23, 13, 2, '#2f3350').l(12, 14, 12, 21, '#d64f8a', 5);
    p.e(11, 9, 8, 8, '#ff7fb2').e(10, 7, 5, 4, '#ffc0da').r(11, 4, 11, 10, '#ff7fb2').r(11, 4, 11, 2, '#ffc0da').r(11, 12, 11, 2, '#d64f8a').rr(21, 2, 5, 14, '#5a6080', 1).r(25, 4, 2, 10, f ? '#ff9d2e' : '#2a2238');
    p.e(10, 9, 4, 4, '#fff').r(10, 7, 3, 4, INK).l(6, 4, 13, 6, INK);
  }),
  roomba: f => spr('rmb' + f, 32, 16, p => {
    p.r(5, 12, 5, 3, '#2a2d44').r(21, 12, 5, 3, '#2a2d44');
    p.rr(1, 6, 29, 7, '#3d4366', 2).rr(4, 3, 23, 4, '#59608c', 1).r(6, 3, 18, 1, '#8b93c4').r(1, 10, 29, 1, '#262a44');
    p.r(23, 7, 5, 3, f ? '#ff3b3b' : '#ffb03b').r(24, 7, 2, 1, '#fff').r(6, 8, 8, 1, '#7dffb0');
  }),
  iron: f => spr('iron' + f, 32, 30, p => {
    p.r(9, 3, 14, 4, '#2f6fd0').r(9, 3, 14, 1, '#8fc0ff').r(8, 5, 4, 6, '#2f6fd0').r(20, 5, 4, 6, '#2f6fd0');
    p.rr(4, 10, 24, 12, '#4a92f0', 2).r(5, 10, 22, 2, '#a8d2ff').r(4, 19, 24, 3, '#2f6fd0');
    p.poly([[2, 22], [30, 22], [26, 29], [6, 29]], '#d8dcea').r(4, 22, 24, 1, '#fff').r(8, 27, 16, 1, f ? '#ff7a3b' : '#9aa0b8');
    p.r(9, 13, 5, 5, '#fff').r(18, 13, 5, 5, '#fff').r(11, 15, 3, 3, INK).r(18, 15, 3, 3, INK).l(8, 11, 14, 14, INK, 2).l(23, 11, 17, 14, INK, 2);
  }),
  washer: f => spr('wash' + f, 40, 42, p => {
    p.r(6, 38, 8, 3, '#4a4f6a').r(26, 38, 8, 3, '#4a4f6a');
    p.rr(3, 3, 34, 36, '#eef1f7', 2).r(33, 4, 3, 33, '#b8bfd2').r(5, 36, 30, 2, '#b8bfd2').r(4, 4, 32, 7, '#59b6d6').r(4, 4, 32, 2, '#a4e2f2').r(7, 6, 8, 3, '#20304f').r(8, 7, 3, 1, '#7dffb0').e(29, 7.5, 2.5, 2.5, '#fff');
    p.e(20, 24, 13, 12, '#8d95ad').e(20, 24, 11, 10, '#1c2b52');
    const a = f * .8; p.poly([[9, 24 + Math.sin(a) * 2], [16, 22 + Math.cos(a) * 2], [24, 25 - Math.sin(a) * 2], [31, 23], [29, 30], [20, 34], [11, 30]], '#3aa7e8');
    p.e(16, 21, 3, 4, '#fff').e(25, 21, 3, 4, '#fff').r(16, 20, 2, 4, INK).r(25, 20, 2, 4, INK).l(12, 15, 18, 18, INK, 2).l(29, 15, 23, 18, INK, 2).e(28, 29, 1.5, 1.5, '#bfeaff');
  }),
  popper: f => spr('pop' + f, 26, 22, p => {
    p.r(4, 19, 4, 2, '#4a4f6a').r(18, 19, 4, 2, '#4a4f6a');
    p.rr(2, 8, 22, 12, '#d9dde9', 2).r(4, 8, 18, 1, '#fff').r(3, 17, 20, 2, '#9aa0b8').r(5, 7, 16, 2, '#3a2a38');
    if (f) p.r(7, 8, 12, 1, '#ff8a2e'); p.r(23, 10 + (f ? 4 : 0), 3, 2, '#e2473b');
    EYE(p, 8, 11, '#fff', 1); EYE(p, 15, 11, '#fff', 1);
  }),
  aircon: f => spr('ac' + f, 38, 20, p => {
    p.rr(2, 2, 34, 12, '#f4f6fa', 2).r(4, 2, 30, 1, '#fff').r(3, 11, 32, 2, '#b8c2d6').r(4, 14, 30, 3, f ? '#7fd6ff' : '#525874').r(5, 14, 28, 1, '#8d95ad').r(28, 5, 4, 1, '#7dffb0');
    p.r(9, 5, 5, 4, INK).r(20, 5, 5, 4, INK).r(11, 6, 2, 2, '#7fd6ff').r(22, 6, 2, 2, '#7fd6ff');
  }),
  icicle: () => spr('icicle', 12, 22, p => { p.poly([[1, 0], [11, 0], [6, 21]], '#a9e6ff').poly([[2, 0], [6, 0], [5, 15]], '#f0fcff').poly([[8, 0], [11, 0], [6, 20]], '#5fb4ea'); }, '#2a5d9c'),
  camera: f => spr('cam' + f, 28, 28, p => { // ねらうカメラ
    p.l(12, 16, 6, 26, '#50556e', 2).l(13, 16, 13, 26, '#50556e', 2).l(14, 16, 21, 26, '#50556e', 2); p.e(8, 4, 4, 3, '#50556e').e(15, 3, 4, 3, '#50556e').rr(4, 6, 17, 11, '#3a3f58', 2).r(5, 6, 15, 2, '#6a6f8c').rr(20, 8, 5, 7, '#8a8fa6', 1).r(24, 8, 2, 7, f ? '#ff5a5a' : '#7df4ff').r(24, 9, 1, 2, '#fff');
    EYE(p, 9, 10); EYE(p, 14, 10); p.r(5, 13, 2, 2, f ? '#ff4d4d' : '#7a2030');
  }),
  radio: f => spr('radio' + f, 32, 24, p => { // ラジカセ
    p.l(8, 2, 23, 2, '#8a8fa6', 2).r(7, 2, 2, 4, '#8a8fa6').r(23, 2, 2, 4, '#8a8fa6').rr(2, 5, 28, 16, '#d8372f', 2).r(3, 6, 26, 2, '#ff8d7a').r(3, 19, 26, 1, '#8c1410'); for (const x of [8, 24]) p.e(x, 14, 5 + f * .8, 5 + f * .8, '#2b2f4a').e(x, 14, 3 + f, 3 + f, '#8a8fa6').e(x, 14, 1.5, 1.5, INK);
    p.r(13, 9, 6, 5, '#fff6e2'); EYE(p, 13, 9); EYE(p, 17, 9); p.r(14, 16, 5, f ? 3 : 1, INK); p.r(5, 21, 4, 2, '#4a4f6a').r(23, 21, 4, 2, '#4a4f6a');
  }),
  duck: f => spr('duck' + f, 26, 24, p => { // アヒル隊長
    p.e(12, 17, 10, 6, '#ffd02e').e(11, 15, 7, 4, '#ffe98a').poly([[2, 11], [7, 14], [3, 19]], '#ffd02e').e(17, 9, 6, 6, '#ffd02e').e(16, 7, 4, 3, '#ffe98a').rr(21, 8, 4, f ? 5 : 3, '#ff7a2e', 1).r(17, 6, 3, 4, INK).r(18, 6, 1, 2, '#fff').l(14, 4, 19, 5, INK).e(9, 17, 5, 3, '#f0a81c').r(12, 2, 9, 2, '#fff').r(14, 1, 5, 2, '#5fb4ea');
  }),
  mic: f => spr('mic' + f, 24, 32, p => { // マイク
    p.r(10, 17, 4, 11, '#50556e').rr(5, 27, 14, 3, '#2b2f4a', 1).e(12, 10, 8, 8, '#c9cede').e(11, 8, 5, 5, '#fff'); for (let i = 0; i < 4; i++) p.r(5, 5 + i * 3, 14, 1, '#9aa0b8'); p.r(4, 14, 16, 3, '#f2c14a').r(4, 14, 16, 1, '#fff0b0'); EYE(p, 11, 7, '#fff', 1); EYE(p, 16, 7, '#fff', 1); if (f) p.e(14, 13, 3, 2, '#8c1430'); p.r(9, 18, 6, 4, '#e8223c').r(10, 18, 1, 4, '#ff8d9a');
  }),
  cassette: f => spr('cas' + f, 30, 22, p => { // カセット
    p.rr(2, 3, 26, 16, '#2c2740', 1).r(3, 3, 24, 1, '#6a62a0').r(5, 5, 20, 5, '#7dd6c0').r(5, 5, 20, 1, '#d2fff2').r(9, 11, 12, 6, '#14101f'); for (const x of [10, 20]) { p.e(x, 14, 3.5, 3.5, '#fff'); const a = f * 1.05; p.l(x, 14, x + Math.cos(a) * 3, 14 + Math.sin(a) * 3, INK).l(x, 14, x - Math.cos(a) * 3, 14 - Math.sin(a) * 3, INK); } p.l(6, 9, 13, 11, INK, 2).l(24, 9, 17, 11, INK, 2).r(8, 18, 14, 2, '#1a1626');
  }),
  ghost: f => spr('gh' + f, 24, 26, p => { // 迷子の電波
    p.e(12, 11, 9, 9, '#b79cff').r(3, 11, 18, 9, '#b79cff'); for (let i = 0; i < 3; i++) p.poly([[3 + i * 6, 20], [9 + i * 6, 20], [6 + i * 6, 25 - (f + i) % 2 * 2]], '#b79cff');
    p.e(9, 8, 4, 3, '#dccfff').r(7, 10, 4, 5, '#fff').r(14, 10, 4, 5, '#fff').r(9, 11, 2, 3, INK).r(16, 11, 2, 3, INK).r(10, 17, 5, 2, '#4a2c8a');
  })
};

/* ============================================================ ボス */
const LEG = (p, x, y, c, d) => { p.r(x, y, 5, 5, '#525874').rr(x - 2, y + 4, 9, 5, c, 1).r(x - 2, y + 8, 9, 1, d); };
const BS = {
  /* 冷蔵庫 レイゾ将軍: 兜(かぶと)つき */
  reizo: (pose, f = 0) => spr('reizo' + pose + f, 64, 66, p => {
    const C = '#cfe9f7', D = '#8db9d6', L = '#ffffff', A = '#2d6bc9', AD = '#1c458c', G = '#f2c14a';
    if (pose === 'slide') {
      p.rr(4, 40, 50, 22, C, 3).r(5, 41, 46, 3, L).r(6, 57, 46, 4, D).r(22, 41, 2, 20, D).r(12, 48, 6, 2, '#7a86a0').r(28, 48, 14, 2, '#7a86a0');
      p.r(8, 53, 3, 5, INK).r(15, 53, 3, 5, INK); p.poly([[54, 38], [62, 34], [58, 48], [62, 60], [54, 62]], G); p.r(50, 40, 5, 22, A); return;
    }
    const q = pose === 'crouch' ? 5 : 0, j = pose === 'jump' ? -2 : 0, y = 12 + q + j;
    LEG(p, 21, 54 + j, A, AD); LEG(p, 38, 54 + j, A, AD);
    const up = pose === 'jump' ? -14 : 0; // 腕
    p.l(16, y + 24, 8, y + 32 + up, '#525874', 4).e(8, y + 34 + up, 5, 5, A).e(7, y + 32 + up, 2, 2, '#8cc0ff');
    p.rr(15, y, 34, 44 - q, C, 3).r(17, y, 28, 2, L).r(45, y + 3, 3, 38 - q, D).r(17, y + 40 - q, 30, 3, D).r(16, y + 2, 2, 38 - q, L);
    p.r(15, y + 17, 34, 2, '#7fa5c0').r(20, y + 5, 2, 9, '#7a86a0').r(20, y + 22, 2, 14, '#7a86a0');
    if (pose === 'open') {
      p.rr(17, y + 19, 30, 21, '#14305f', 1).r(19, y + 27, 26, 1, '#6fc7f5').r(19, y + 34, 26, 1, '#6fc7f5').e(26, y + 24, 3, 3, '#ff7a6b').r(33, y + 21, 5, 6, '#7dffb0').e(37, y + 31, 4, 3, '#fff').r(24, y + 29, 6, 5, '#ffd93b');
      p.rr(46, y + 18, 12, 23, L, 1).r(48, y + 20, 8, 19, C);
    }
    p.l(48, y + 24, 56, y + 31 + up, '#525874', 4).e(56, y + 33 + up, 5, 5, A);
    // 顔
    p.r(27, y + 7, 6, 6, '#fff').r(39, y + 7, 6, 6, '#fff').r(30, y + 8, 3, 4, INK).r(41, y + 8, 3, 4, INK).l(25, y + 4, 34, y + 8, INK, 2).l(47, y + 4, 39, y + 8, INK, 2);
    // 兜
    p.poly([[11, y + 3], [16, y - 5], [48, y - 5], [53, y + 3]], A).r(18, y - 5, 28, 2, '#6fa8ff').r(13, y + 1, 38, 2, AD);
    p.poly([[32, y - 3], [20, y - 12], [24, y - 2]], G).poly([[32, y - 3], [44, y - 12], [40, y - 2]], G).e(32, y - 3, 3, 3, G).r(31, y - 5, 1, 1, '#fff');
  }),
  /* トースター トースト番長: 食パンのリーゼント */
  toast: (pose, f = 0) => spr('toast' + pose + f, 64, 56, p => {
    const C = '#d3d8e6', D = '#8f96ae', L = '#fff', A = '#d3302c', AD = '#8c1722', y = pose === 'crouch' ? 26 : pose === 'jump' ? 16 : 20;
    if (pose === 'jump') { p.l(22, 42, 16, 48, '#525874', 4).rr(9, 46, 11, 6, A, 1).l(42, 42, 48, 46, '#525874', 4).rr(44, 45, 11, 6, A, 1); }
    else { const s = pose === 'dash' ? (f ? 3 : -3) : 0; LEG(p, 19 + s, 44, A, AD); LEG(p, 39 - s, 44, A, AD); }
    p.l(12, y + 14, 6, y + 20, '#525874', 4).e(6, y + 21, 5, 5, A);
    // パン
    const b = pose === 'fire' ? 9 : 0; p.rr(18, y - 9 + b, 14, 14, '#c9853c', 2).rr(20, y - 7 + b, 10, 12, '#ffdf9e', 1);
    p.rr(9, y, 46, 25, C, 4).r(13, y, 37, 2, L).r(51, y + 4, 3, 17, D).r(12, y + 21, 40, 3, D).r(14, y + 1, 36, 3, '#4a2030').r(16, y + 2, 32, 1, pose === 'fire' || pose === 'dash' ? '#ffb02e' : '#ff5a2e');
    // リーゼント(トースト)
    p.poly([[34, y - 1], [36, y - 12], [46, y - 17], [60, y - 14], [62, y - 5], [52, y]], '#b06a26').poly([[37, y - 3], [39, y - 11], [47, y - 14], [57, y - 12], [58, y - 6], [51, y - 3]], '#f0b45c').l(41, y - 10, 53, y - 11, '#ffe2a0', 2);
    // 顔: サングラス
    p.rr(26, y + 7, 13, 6, INK, 1).rr(41, y + 7, 12, 6, INK, 1).r(38, y + 8, 4, 2, INK).l(28, y + 8, 31, y + 11, '#ff9d6b', 1).l(43, y + 8, 46, y + 11, '#ff9d6b', 1);
    p.r(33, y + 16, 14, 4, '#4a2030').r(34, y + 16, 12, 1, '#fff').r(37, y + 16, 1, 3, '#4a2030').r(42, y + 16, 1, 3, '#4a2030').r(11, y + 8, 3, 9, A).r(11, y + 8, 3, 2, '#ff8d7a');
    p.l(52, y + 14, 58, y + 19, '#525874', 4).e(58, y + 20, 5, 5, A).e(57, y + 18, 2, 2, '#ff8d7a');
  }),
  /* 扇風機 センプー仙人: ひげと雲 */
  sen: (pose, f = 0) => spr('sen' + pose + f, 60, 66, p => {
    const G = '#2fa36b', GD = '#17693f', L = '#a5f0bd', W = '#fdfbf2';
    // 雲
    if (pose !== 'dive') { p.e(18, 58, 10, 6, '#fff').e(42, 58, 10, 6, '#fff').e(30, 56, 13, 7, '#fff').e(30, 61, 18, 4, '#cfe3f5'); }
    p.r(27, 36, 6, 18, '#c7cede').r(27, 36, 2, 18, '#fff').rr(17, 48, 26, 9, G, 2).r(19, 48, 22, 2, L).r(18, 55, 24, 2, GD);
    p.l(20, 50, 11, 42, '#7f86a0', 3).e(10, 41, 4, 4, G); p.l(40, 50, 50, 44, '#7f86a0', 3).e(51, 43, 4, 4, G).l(52, 20, 52, 56, '#a06a34', 2).e(52, 18, 4, 4, '#f2c14a');
    // 頭 = 羽根
    p.e(30, 22, 20, 20, '#8d95ad').e(30, 22, 18, 18, '#e2f4ff');
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + f * .52 + .2; p.poly([[30, 22], [30 + Math.cos(a - .1) * 17, 22 + Math.sin(a - .1) * 17], [30 + Math.cos(a + .45) * 17, 22 + Math.sin(a + .45) * 17], [30 + Math.cos(a + .9) * 11, 22 + Math.sin(a + .9) * 11]], i % 2 ? '#58c78b' : '#7be0a6'); }
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; p.l(30 + Math.cos(a) * 11, 22 + Math.sin(a) * 11, 30 + Math.cos(a) * 18, 22 + Math.sin(a) * 18, '#aab4cc'); }
    p.e(30, 22, 11, 11, W).e(29, 20, 8, 7, '#fff');
    const an = pose === 'blow' || pose === 'dive';
    if (an) p.r(25, 19, 4, 4, INK).r(34, 19, 4, 4, INK).r(27, 20, 1, 1, '#fff').r(36, 20, 1, 1, '#fff'); else p.r(24, 21, 5, 1, INK).r(33, 21, 5, 1, INK);
    p.l(22, 16, 28, 18, '#c9cede', 2).l(40, 16, 34, 18, '#c9cede', 2);
    if (pose === 'blow') p.e(32, 27, 3, 3, INK); else p.r(29, 25, 5, 1, '#c4541a');
    p.poly([[23, 26], [37, 26], [35, 36], [30, 46], [25, 36]], '#fff').l(29, 30, 30, 42, '#c9d2e4');
  }),
  /* 電子レンジ チーン博士 */
  chin: (pose, f = 0) => spr('chin' + pose + f, 60, 58, p => {
    const C = '#5b4a9c', D = '#3a2c70', L = '#a796ea', Y = '#ffd93b';
    p.l(23, 42, 23, 50, '#525874', 4).rr(16, 49, 12, 6, Y, 1).l(37, 42, 37, 50, '#525874', 4).rr(33, 49, 12, 6, Y, 1);
    const up = pose === 'cast' ? -16 : 0;
    p.l(9, 28, 5, 36 + up, '#fff', 5).e(5, 38 + up, 4, 4, Y).l(51, 28, 55, 36 + up, '#fff', 5).e(55, 38 + up, 4, 4, Y);
    // 白衣
    p.poly([[10, 34], [50, 34], [54, 48], [6, 48]], '#fff').r(29, 35, 2, 13, '#c5cbe0').r(8, 46, 44, 2, '#c5cbe0');
    p.rr(6, 8, 48, 29, C, 3).r(9, 8, 41, 2, L).r(50, 11, 3, 22, D).r(8, 33, 43, 3, D);
    p.rr(9, 12, 29, 20, '#17122e', 2).rr(11, 14, 25, 16, pose === 'cast' ? '#ffd93b' : '#ff9d3b', 2);
    p.e(17, 20, 4, 4, '#fff').r(17, 19, 3, 4, INK).e(29, 20, 5, 5, '#fff').e(29, 20, 4, 4, '#d6f3ff').r(28, 19, 3, 4, INK).l(33, 24, 34, 29, Y).l(12, 13, 19, 15, INK, 2).l(34, 13, 26, 15, INK, 2).r(18, 26, 10, 2, '#7a2010').r(20, 26, 6, 1, '#fff');
    p.r(41, 12, 10, 6, '#101820'); const n = ['88', '3', '2', '1', '0'][pose === 'cast' ? f : 0];
    p.r(41, 21, 4, 3, L).r(47, 21, 4, 3, L).r(41, 26, 4, 3, L).r(47, 26, 4, 3, L).r(41, 31, 10, 2, '#ff5a5a');
    text(p.g, n, n.length > 1 ? 42 : 45, 13, '#7dffb0', 1, null);
    p.l(17, 8, 12, 2, '#fff', 3).l(24, 8, 24, 1, '#fff', 3).l(36, 8, 37, 1, '#fff', 3).l(43, 8, 48, 2, '#fff', 3);
  }),
  /* 洗濯機 センタク丸 (チュートリアルのボス) */
  senta: (pose, f = 0) => spr('senta' + pose + f, 56, 58, p => {
    const j = pose === 'jump' ? -1 : pose === 'crouch' ? 4 : 1;
    LEG(p, 14, 46 + Math.min(0, j), '#e8b72c', '#a8780c'); LEG(p, 36, 46 + Math.min(0, j), '#e8b72c', '#a8780c');
    p.l(8, 28 + j, 3, 36 + j, '#525874', 4).e(4, 38 + j, 4, 4, '#e8b72c').l(48, 28 + j, 53, 36 + j, '#525874', 4).e(52, 38 + j, 4, 4, '#e8b72c');
    p.rr(6, 6 + j, 44, 41 - Math.max(0, j), '#f1efe6', 3).r(9, 6 + j, 38, 2, '#fff').r(46, 9 + j, 3, 34 - Math.max(0, j), '#c4bfae').r(6, 9 + j, 44, 7, '#4db39a').r(6, 9 + j, 44, 1, '#a9ead9').r(10, 11 + j, 12, 3, '#1d3330').r(11, 12 + j, 5, 1, '#7dffb0').e(41, 12.5 + j, 3, 3, '#fff');
    p.e(28, 30 + j, 15, 14, '#8d95ad').e(28, 30 + j, 13, 12, '#1c2b52'); const a = f * 1.2;
    p.poly([[15, 31 + j + Math.sin(a) * 2], [23, 28 + j + Math.cos(a) * 2], [32, 32 + j - Math.sin(a) * 2], [41, 29 + j], [38, 38 + j], [28, 42 + j], [18, 38 + j]], '#3aa7e8');
    p.e(23, 27 + j, 4, 5, '#fff').e(34, 27 + j, 4, 5, '#fff').r(23, 26 + j, 3, 4, INK).r(34, 26 + j, 3, 4, INK).l(17, 19 + j, 26, 23 + j, INK, 2).l(40, 19 + j, 31, 23 + j, INK, 2);
    p.rr(18, 2 + j, 20, 5, '#e84d3d', 1).l(38, 5 + j, 46, 2 + j, '#e84d3d', 2); // はちまき
  }),
  /* 湯沸かし器 ユワカシ入道: 手ぬぐいと のれん */
  yu: (pose, f = 0) => spr('yu' + pose + f, 64, 62, p => {
    const j = pose === 'crouch' ? 5 : pose === 'jump' ? -1 : 1, C = '#f3efe4', D = '#c2b9a6', B = '#2f6fb0', BD = '#1b4676', up = pose === 'cast' ? -16 : pose === 'jump' ? -8 : 0;
    LEG(p, 19, 50 + Math.min(0, j), '#b9793e', '#7a4a20'); LEG(p, 40, 50 + Math.min(0, j), '#b9793e', '#7a4a20');
    p.l(11, 32 + j, 5, 40 + j + up, '#e0917a', 5).e(5, 42 + j + up, 5, 5, '#f0a890').l(53, 32 + j, 59, 40 + j + up, '#e0917a', 5).e(59, 42 + j + up, 5, 5, '#f0a890');
    p.r(28, 1 + j, 8, 8, '#a8aebf').r(28, 1 + j, 2, 8, '#e6e9f2').rr(9, 8 + j, 46, 42 - Math.max(0, j), C, 5).r(13, 8 + j, 37, 2, '#fff').r(51, 13 + j, 3, 32 - Math.max(0, j), D);
    // 手ぬぐい
    p.rr(8, 6 + j, 48, 7, '#fff', 2).r(12, 9 + j, 40, 2, B).poly([[52, 8 + j], [62, 3 + j], [60, 12 + j]], '#fff');
    p.r(18, 20 + j, 9, 3, INK).r(37, 20 + j, 9, 3, INK).l(15, 15 + j, 27, 18 + j, INK, 3).l(49, 15 + j, 37, 18 + j, INK, 3).e(32, 25 + j, 4, 3, '#e6a08c').r(24, 30 + j, 16, 2, '#a8402e').l(20, 27 + j, 24, 30 + j, '#a8402e').l(44, 27 + j, 40, 30 + j, '#a8402e');
    // のぞき窓の種火
    const hot = pose === 'cast' || pose === 'crouch'; p.rr(22, 34 + j, 20, 9, '#2a1a20', 2); for (let i = 0; i < 4; i++) p.poly([[24 + i * 4, 42 + j], [26 + i * 4, (hot ? 34 : 37) + j + (i + f) % 2], [28 + i * 4, 42 + j]], hot ? '#ff7a2e' : '#4fa8ff');
    if (j < 4) p.poly([[12, 44 + j], [52, 44 + j], [54, 52 + j], [44, 50 + j], [32, 53 + j], [20, 50 + j], [10, 52 + j]], B).r(12, 44 + j, 40, 1, '#7fb4ea').poly([[29, 46 + j], [35, 46 + j], [32, 51 + j]], '#fff');
  }),
  /* カラオケ機 コブシ座長: 金の衣装 */
  kou: (pose, f = 0) => spr('kou' + pose + f, 66, 66, p => {
    const j = pose === 'crouch' ? 5 : pose === 'jump' ? -1 : 1, up = pose === 'cast' ? -15 : 0, A = '#c41c38', AD = '#7d0d22', G = '#f2c14a';
    LEG(p, 21, 54 + Math.min(0, j), '#1c1622', '#000'); LEG(p, 41, 54 + Math.min(0, j), '#1c1622', '#000');
    // 羽織
    p.poly([[14, 30 + j], [52, 30 + j], [60, 54], [6, 54]], A).poly([[27, 30 + j], [39, 30 + j], [33, 50]], '#fff').l(27, 31 + j, 33, 48, G, 2).l(39, 31 + j, 33, 48, G, 2).r(7, 52, 52, 2, G); for (const [x, y] of [[15, 46], [50, 45], [20, 38]]) p.e(x, y + j / 2, 3, 3, G).e(x, y + j / 2, 1, 1, A);
    p.l(13, 34 + j, 5, 42 + j + up, A, 6).e(5, 44 + j + up, 4, 4, '#e6e9f2').l(52, 34 + j, 55, 28 + j + up, A, 6).e(56, 26 + j + up, 4, 4, '#e6e9f2');
    p.r(54, 14 + j + up, 4, 12, '#50556e').e(56, 11 + j + up, 5, 5, '#c9cede').e(55, 10 + j + up, 2, 2, '#fff');
    // 本体
    p.rr(10, 5 + j, 44, 27, '#4a3f5c', 3).r(13, 5 + j, 37, 2, '#9484ad').rr(14, 9 + j, 36, 19, '#160f1f', 3).rr(16, 11 + j, 32, 15, pose === 'cast' ? '#ff5a78' : '#3f6fd0', 2);
    p.e(25, 17 + j, 4, 4, '#fff').e(39, 17 + j, 4, 4, '#fff').r(25, 16 + j, 3, 3, INK).r(37, 16 + j, 3, 3, INK).l(20, 11 + j, 29, 14 + j, INK, 2).l(44, 11 + j, 35, 14 + j, INK, 2); if (pose === 'cast') p.e(32, 23 + j, 4, 3, '#5a0818'); else p.r(28, 23 + j, 8, 2, '#fff');
    for (let i = 0; i < 6; i++) p.r(13 + i * 7, 30 + j, 4, 3, ['#ffd93b', '#ff5a78', '#7df4ff'][(i + f) % 3]);
    // ちょんまげ風のアンテナと電飾
    p.e(32, 3 + j, 12, 4, INK).rr(26, 0, 12, 4 + Math.max(0, j), INK, 1).r(28, 1, 5, 1, '#6a5f7c').e(9, 12 + j, 3, 3, f % 2 ? '#ffd93b' : '#fff').e(55, 12 + j, 3, 3, f % 2 ? '#fff' : '#ffd93b').e(9, 24 + j, 3, 3, f % 2 ? '#fff' : '#ffd93b').r(8, 27 + j, 2, 1, AD);
  }),
  /* ビデオデッキ マキモド伯爵: シルクハットとマント */
  vhs: (pose, f = 0) => spr('vhs' + pose + f, 74, 60, p => {
    const j = pose === 'crouch' ? 5 : pose === 'jump' ? -2 : 1, C = '#3b3f4c', L = '#8d93a8', D = '#22252f', up = pose === 'cast' ? -14 : 0, w = pose === 'dash' ? 6 : 0;
    p.poly([[10, 26 + j], [62, 26 + j], [70 - w * 3, 54 - w], [56, 50], [40, 55], [22, 50], [2 - w, 54 - w]], '#4a1c5e').poly([[14, 30 + j], [58, 30 + j], [60, 48], [14, 48]], '#7a2f95');
    LEG(p, 24, 48 + Math.min(0, j), '#e6dcc4', '#a89c80'); LEG(p, 44, 48 + Math.min(0, j), '#e6dcc4', '#a89c80');
    p.l(12, 32 + j, 6, 40 + j + up, D, 4).e(6, 42 + j + up, 4, 4, '#fff').l(62, 32 + j, 68, 40 + j + up, D, 4).e(68, 42 + j + up, 4, 4, '#fff');
    p.rr(8, 19 + j, 58, 27 - Math.max(0, j), C, 3).r(12, 19 + j, 49, 2, L).r(62, 24 + j, 3, 17 - Math.max(0, j), D).r(10, 42, 54, 2, D);
    // 挿入口 = 目
    p.rr(13, 23 + j, 34, 9, '#0f0c16', 1).r(14, 24 + j, 32, 1, '#5a5f74').r(20, 25 + j, 6, 6, '#ffd24a').r(35, 25 + j, 6, 6, '#ffd24a').r(23, 26 + j, 3, 4, INK).r(35, 26 + j, 3, 4, INK).l(17, 22 + j, 27, 25 + j, INK, 2).l(44, 22 + j, 34, 25 + j, INK, 2).l(39, 31 + j, 41, 36 + j, '#d8a92a');
    p.poly([[30, 35 + j], [18, 33 + j], [14, 37 + j], [22, 38 + j]], '#e6dcc4').poly([[30, 35 + j], [42, 33 + j], [46, 37 + j], [38, 38 + j]], '#e6dcc4');
    p.rr(49, 23 + j, 14, 8, '#101820', 1); const s = ['12', 'X2', 'X8', '00'][f % 4]; text(p.g, s, 52, 25 + j, pose === 'cast' ? '#ff6b6b' : '#7dffb0', 1, null); for (let i = 0; i < 3; i++) p.r(50 + i * 5, 34 + j, 3, 3, i ? L : '#ff5a5a');
    // シルクハット
    p.rr(21, 14 + j, 32, 5, '#17131f', 1).rr(26, 2 + j, 22, 14, '#17131f', 1).r(26, 11 + j, 22, 3, '#b3263c').r(28, 3 + j, 3, 8, '#4a4258');
  }),
  /* ブラウン管テレビ ブラウン大帝 */
  tv: (pose, f = 0) => spr('tv' + pose + f, 96, 92, p => {
    const br = pose === 'rage' || pose === 'ragehit', C = br ? '#4a2f3c' : '#a8622e', D = br ? '#2c1a28' : '#6e3a1c', L = br ? '#7d5560' : '#dd9a55', G = '#f2c14a';
    const col = { ice: '#3f9dff', fire: '#ff4a34', wind: '#33c26c', elec: '#ffd02e', idle: '#33406a', rage: '#1a1020', ragehit: '#fff', off: '#0c0a14' }[pose] || '#33406a';
    p.l(44, 16, 26, 2, '#c9cede', 2).l(52, 16, 72, 2, '#c9cede', 2).e(26, 3, 3, 3, br ? '#ff4d4d' : G).e(72, 3, 3, 3, br ? '#ff4d4d' : G).rr(38, 13, 20, 6, D, 2);
    // 王冠
    p.poly([[36, 18], [34, 6], [41, 12], [48, 3], [55, 12], [62, 6], [60, 18]], G).r(37, 15, 22, 2, '#ffe9a0').r(47, 10, 3, 3, '#ff4d4d');
    p.r(16, 78, 8, 10, D).r(72, 78, 8, 10, D).r(13, 87, 14, 3, '#525874').r(69, 87, 14, 3, '#525874');
    p.rr(6, 18, 84, 62, C, 4).r(10, 18, 75, 3, L).r(86, 24, 3, 50, D).r(9, 75, 78, 4, D).r(7, 22, 2, 52, L);
    for (let i = 0; i < 6; i++) p.r(12, 30 + i * 8, 52, 1, mix(C, D, .5));
    p.rr(11, 24, 58, 50, '#241a22', 5).rr(14, 27, 52, 44, col, 5).rr(16, 28, 48, 4, mix(col, '#ffffff', .35), 2).r(16, 64, 48, 5, mix(col, '#000000', .25));
    const k = pose === 'ice' || pose === 'elec' ? INK : '#fff', eye = br ? '#ff4d4d' : '#fff';
    if (pose !== 'off') {
      if (br) { for (let i = 0; i < 90; i++) p.r(15 + hash(i, f) * 49, 29 + hash(f + 3, i) * 40, 2, 1, pick2(i)); p.poly([[20, 36], [34, 44], [20, 50]], eye).poly([[60, 36], [46, 44], [60, 50]], eye).poly([[24, 60], [30, 55], [35, 60], [40, 55], [45, 60], [50, 55], [56, 60], [50, 66], [30, 66]], eye); }
      else { p.e(29, 46, 8, 8, '#fff').e(51, 46, 8, 8, '#fff').e(31, 47, 4, 5, INK).e(49, 47, 4, 5, INK).r(31, 44, 2, 2, '#fff').r(49, 44, 2, 2, '#fff').l(19, 34, 36, 41, INK, 3).l(61, 34, 44, 41, INK, 3); p.poly([[26, 58], [40, 61], [54, 58], [50, 66], [30, 66]], INK).r(32, 60, 16, 2, '#fff'); p.poly([[40, 56], [28, 54], [22, 58], [30, 60]], '#5a3218').poly([[40, 56], [52, 54], [58, 58], [50, 60]], '#5a3218'); }
    } else p.r(38, 48, 5, 2, '#fff');
    // チャンネルつまみ
    p.rr(72, 26, 14, 46, D, 2).e(79, 35, 5, 5, '#e8e2d2').r(78, 31, 2, 5, INK).e(79, 48, 5, 5, '#e8e2d2').l(79, 48, 82, 45, INK, 2); for (let i = 0; i < 4; i++) p.r(75, 58 + i * 3, 8, 1, INK);
    function pick2(i) { return ['#8b8b9c', '#d8d8e8', '#55556a'][i % 3]; }
  }),
  hand: f => spr('hand' + f, 34, 38, p => { // コンセントの手
    p.r(14, 0, 6, 10, '#2a2436').rr(4, 9, 26, 18, '#f0ead8', 3).r(6, 10, 21, 2, '#fff').r(5, 23, 24, 3, '#c5bca4').r(9, 27, 4, 10, '#d4a62a').r(21, 27, 4, 10, '#d4a62a').r(9, 27, 2, 10, '#ffe58a').r(21, 27, 2, 10, '#ffe58a').r(10, 15, 14, 2, '#b8ae94').r(10, 18, 14, 2, '#b8ae94'); if (f) p.r(12, 14, 10, 6, '#ff4d4d');
  })
};
function bossSprite(id, pose, f) { return BS[id](pose, f); }

/* ============================================================ 弾・アイテム */
const FX = {
  shot0: c => spr('s0' + c, 14, 12, p => p.e(6, 6, 4, 4, PAL[c].M).e(6, 6, 2.5, 2.5, '#fff').l(11, 2, 12, 4, PAL[c].L).l(12, 4, 12, 8, PAL[c].L).l(12, 8, 11, 10, PAL[c].L), null),
  shot1: (c, f) => spr('s1' + c + f, 24, 20, p => { p.e(9, 10, 6, 6, PAL[c].M).e(10, 10, 4, 4, '#fff'); for (const k of [0, 5]) { const x = 14 + k + f; p.l(x, 4 - k / 3, x + 2, 7, PAL[c].L, 2).l(x + 2, 7, x + 2, 12, PAL[c].L, 2).l(x + 2, 12, x, 15 + k / 3, PAL[c].L, 2); } }, null),
  shot2: (c, f) => spr('s2' + c + f, 44, 36, p => { p.e(15 - f, 18, 14, 9, PAL[c].D).e(17, 18, 11, 10, PAL[c].M).e(20, 18, 8, 7, PAL[c].L).e(21, 18, 5, 5, '#fff'); for (const k of [0, 6]) { const x = 28 + k + f, h = 9 + k; p.l(x, 18 - h, x + 4, 18 - h / 2, k ? PAL[c].M : '#fff', 2).l(x + 4, 18 - h / 2, x + 4, 18 + h / 2, k ? PAL[c].M : '#fff', 2).l(x + 4, 18 + h / 2, x, 18 + h, k ? PAL[c].M : '#fff', 2); } }, null),
  ice: f => spr('wi' + f, 24, 18, p => p.poly([[1, 9], [9, 2], [23, 9], [9, 16]], '#7fd6ff').poly([[4, 9], [9, 4], [20, 9]], '#eafaff').poly([[2 + f, 4], [6, 1], [7, 5]], '#bfeaff').poly([[2 + f, 14], [6, 17], [7, 13]], '#bfeaff'), '#1a55bd'),
  bread: f => spr('br' + f, 18, 18, p => p.rr(2, 3, 14, 13, '#b06a26', 3).rr(4, 5, 10, 9, '#ffcf7a', 1).r(6, 7, 2, 2, '#e09a3c').r(10, 10, 2, 2, '#e09a3c').r(4 + f * 4, 1, 3, 3, '#ff5a2e').r(9 - f * 3, 1, 2, 2, '#ffd93b'), INK),
  wind: f => spr('ww' + f, 34, 36, p => { for (let i = 0; i < 6; i++) { const w = 5 + i * 2.2, y = 32 - i * 5.6, o = Math.sin(f * 1.6 + i) * 3; p.e(17 + o, y, w, 3.2, i % 2 ? '#5fd68f' : '#c8ffd8').e(17 + o + 1, y - 1, w - 3, 1.6, '#fff'); } }, '#0f7040'),
  shard: () => spr('esh', 16, 10, p => p.poly([[0, 5], [6, 0], [16, 5], [6, 10]], '#9fe3ff').poly([[3, 5], [7, 2], [13, 5]], '#fff'), '#1a55bd'),
  orb: (c, f) => spr('orb' + c + f, 14, 14, p => p.e(7, 7, 5 + f, 5 + f, c).e(7, 7, 3 + f, 3 + f, mix(c, '#ffffff', .55)).e(6, 6, 1.6, 1.6, '#fff'), INK),
  bubble: () => spr('bub', 18, 18, p => { p.e(9, 9, 7, 7, '#6cc9f0').e(9, 9, 6, 6, '#bdefff').e(7, 6, 2, 2, '#fff'); }, '#256fb0'),
  blade: f => spr('bld' + f, 24, 24, p => { for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + f * .55; p.poly([[12, 12], [12 + Math.cos(a) * 10, 12 + Math.sin(a) * 10], [12 + Math.cos(a + .8) * 9, 12 + Math.sin(a + .8) * 9]], '#7be0a6'); } p.e(12, 12, 3, 3, '#fff'); }, '#17693f'),
  flame: f => spr('flm' + f, 16, 20, p => p.poly([[2, 19], [1 + f, 10], [5, 12], [7 + f, 1], [11, 9], [14 - f, 7], [14, 19]], '#ff5a1f').poly([[4, 19], [5, 13], [8, 6 + f], [11, 13], [12, 19]], '#ffb02e').poly([[6, 19], [8, 12 + f], [10, 19]], '#fff3b0'), null),
  note: f => spr('note' + f, 14, 16, p => p.r(5, 2, 2, 9, '#ff5a8a').r(5, 2, 7, 2, '#ff5a8a').r(10, 2, 2, 7, '#ff5a8a').e(4, 11, 3, 2.5, f ? '#ff9ab8' : '#ff5a8a').e(9, 9, 3, 2.5, f ? '#ff9ab8' : '#ff5a8a')),
  goal: f => spr('goal' + f, 52, 60, p => { // つぎの番組へのテレビ
    p.r(14, 46, 4, 13, '#50556e').r(34, 46, 4, 13, '#50556e').r(10, 57, 32, 2, '#50556e').l(26, 12, 18, 2, '#8a8fa6').l(26, 12, 35, 3, '#8a8fa6').rr(3, 10, 46, 37, '#8a5a2c', 3).r(5, 11, 42, 2, '#d79a50').rr(6, 14, 34, 29, INK, 2);
    ['#e6e6e6', '#e8d43a', '#3ac6d8', '#3fbf55', '#c944b8', '#d8372f'].forEach((c, i) => p.r(8 + i * 5, 16, 5, 25, c)); p.poly([[16 + f * 2, 19], [31 + f * 2, 28.5], [16 + f * 2, 38]], INK).poly([[18 + f * 2, 22], [28 + f * 2, 28.5], [18 + f * 2, 35]], '#fff'); p.e(44, 20, 2.5, 2.5, '#fff6e2').e(44, 28, 2.5, 2.5, '#fff6e2').r(42, 35, 5, 1, INK).r(42, 38, 5, 1, INK);
  }),
  screw: f => spr('scr' + f, 12, 12, p => { const w = [4, 3, 1, 3][f]; p.e(6, 3.5, w + .5, 2.5, '#ffd24a').r(5, 5, 2, 6, '#d99a1c').r(5, 7, 2, 1, '#fff0a8').r(5, 9, 2, 1, '#fff0a8'); if (w > 2) p.r(6 - w + 1, 3, w * 2 - 2, 1, '#a8690a'); }),
  bigscrew: f => spr('bscr' + f, 18, 18, p => { const w = [7, 5, 2, 5][f]; p.e(9, 5, w, 4, '#7df4ff').e(9, 4, Math.max(1, w - 2), 2, '#fff').r(7, 8, 4, 9, '#39a9d6').r(7, 10, 4, 1, '#fff').r(7, 13, 4, 1, '#fff'); }),
  heal: b => spr('heal' + b, 18, 18, p => { const s = b ? 0 : 3; p.rr(3 + s, 4 + s, 12 - s * 2, 12 - s, '#2ecb71', 1).r(7, 2 + s, 4, 2, '#e6ebf5').r(4 + s, 5 + s, 2, 9 - s, '#a6f7c6'); if (b) p.r(8, 7, 2, 6, '#fff').r(6, 9, 6, 2, '#fff'); else p.r(8, 10, 2, 4, '#fff').r(7, 11, 4, 2, '#fff'); }),
  energy: () => spr('enr', 18, 16, p => { p.rr(1, 3, 16, 10, '#4a4f6a', 2).r(3, 5, 5, 3, '#2f8dff').r(10, 5, 5, 3, '#e8223c').r(3, 9, 5, 2, '#1fae5b').r(10, 9, 5, 2, '#f6bd12'); }),
  tape: f => spr('tape' + f, 24, 18, p => { p.rr(1, 2, 22, 13, '#2c2740', 1).r(2, 2, 20, 1, '#6a62a0').r(4, 4, 16, 4, ['#ffd24a', '#fff3b0'][f]).e(7, 11, 2.5, 2.5, '#fff').e(17, 11, 2.5, 2.5, '#fff').r(10, 10, 4, 3, '#59b6d6'); }),
  outlet: on => spr('outl' + on, 28, 34, p => { p.rr(3, 4, 22, 28, on ? '#fff6e2' : '#b8b3a8', 2).r(4, 5, 20, 1, '#fff').r(4, 29, 20, 2, on ? '#d9cdb8' : '#8d897f').rr(7, 8, 14, 9, on ? '#ffe9b0' : '#9a958a', 1).r(10, 10, 2, 5, INK).r(16, 10, 2, 5, INK).rr(7, 19, 14, 9, on ? '#ffe9b0' : '#9a958a', 1).r(10, 21, 2, 5, INK).r(16, 21, 2, 5, INK).r(12, 1, 4, 3, on ? '#2ecb71' : '#e2473b'); }),
  spring: f => spr('spg' + f, 20, 18, p => { const y = f ? 0 : 6; p.rr(2, 10, 16, 8, '#d9dde9', 1).r(3, 10, 14, 1, '#fff').r(3, 15, 14, 2, '#8f96ae').r(5, 10, 10, 1, '#4a2030').rr(4, y, 12, 10 - (f ? 0 : 4), '#c9853c', 2).rr(6, y + 2, 8, 8 - (f ? 0 : 4), '#ffdf9e', 1); }),
  plat: (th, w) => spr('plt' + th + w, w, 14, p => { const c = { sofa: ['#c9a36a', '#e8cd98', '#8a6538'], ice: ['#8fd3f2', '#eafaff', '#4a8fc4'], fire: ['#8a8fa6', '#cfd4e4', '#50556e'], wind: ['#fff6e2', '#ffffff', '#e0785a'], elec: ['#ffd02e', '#fff3a0', '#7a5a10'], tv: ['#ff6a2b', '#ffb072', '#8c2c10'], yu: ['#e8b874', '#fff0cc', '#8a5a2c'], kou: ['#f2c14a', '#fff6cc', '#8c6a1e'], vhs: ['#3a3548', '#7dd6c0', '#17131f'] }[th]; p.rr(1, 2, w - 2, 8, c[0], 2).r(3, 2, w - 6, 2, c[1]).r(2, 7, w - 4, 3, c[2]); for (let x = 7; x < w - 6; x += 12) p.r(x, 5, 3, 1, c[2]); p.r(w / 2 - 3, 10, 6, 3, '#525874'); }),
  up: f => spr('up' + f, 22, 28, p => p.r(9, 17, 3, 10, '#525874').rr(1, 1, 20, 18, '#241d38', 2).poly([[11, 3], [18, 10], [14, 10], [14, 16], [8, 16], [8, 10], [4, 10]], f ? '#7dffb0' : '#2ecb71')),
  sign: () => spr('sign', 20, 24, p => p.r(9, 14, 3, 9, '#8a5a2c').rr(1, 2, 18, 13, '#fff6e2', 1).r(2, 13, 16, 1, '#c5bca4').r(4, 5, 12, 1, '#37405f').r(4, 8, 9, 1, '#37405f').r(14, 8, 2, 2, '#ff6a2b'))
};
