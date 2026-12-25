// 全ステージが「実際の操作と物理」でクリア可能かを探索で確かめる
// 使い方: python3 -m http.server 8123 を起動してから node tools/solve.js [ステージ番号]
//         1区画だけなら ステージ@区画 (例 node tools/solve.js 5@4)。+時刻 で入る瞬間を1つにしぼる (例 3@5+120)
//         深夜放送は d種:枠 (例 node tools/solve.js d7:5,d7:6)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 900, height: 416 } }); pg.on('pageerror', e => console.log('ERR', e.message));
  await pg.goto('http://localhost:8123/index.html'); await pg.waitForTimeout(400); let ng = 0;
  for (const i of process.argv[2] ? process.argv[2].split(',').map(v => /[d@]/.test(v) ? v : +v) : [0, 1, 2, 3, 4, 5, 6, 7, 8]) {
    const r = await pg.evaluate(i => {
      let only = -1, at = null; if (typeof i === 'string' && i.includes('@')) { const [a, k, t] = i.split(/[@+]/).map(Number); i = a; only = k; if (t >= 0) at = [t]; }
      SAVE.up = {}; SAVE.tapes = {}; if (typeof i === 'string') { const [s, n] = i.slice(1).split(':').map(Number); startLevel(0); G.run.deep = { seed: s, n, perks: {}, used: [], bo: 0 }; loadLevel(deepDef(G.run.deep)); G.run.deep = null; } else startLevel(i); G.st = 'solve'; G.sim = true; G.en = []; const L = G.L, out = [];
      for (let k = 0; k < L.grid.length; k++) if (L.grid[k] === 'I' || L.grid[k] === '*') L.grid[k] = '.';
      const mv = G.pl.slice(), setP = T => { G.T = T; for (const p of mv) { if (p.k !== 'F') platAt(p, T); p.dx = p.dy = 0; } };
      const clone = p => { const q = Object.assign(Object.create(Player.prototype), p); return q; };
      const A = [{ r: 1 }, { r: 1, j: 1 }, { r: 1, d: 1 }, { r: 1, j: 1, d: 1 }, {}, { l: 1 }, { l: 1, j: 1 }, { j: 1 }, { l: 1, d: 1 }, { l: 1, j: 1, d: 1 }], N = 8;
      let starts = [{ p: clone(G.P), T: 0 }];
      if (only > 0) { const s = L.segs[only]; let ty = s.y + s.h - 3; const tx = s.x + 1; if (s.h > 13 ? !solid(tx, ty) || solid(tx, ty - 1) : true) { ty = s.y + 4; while (!solid(tx, ty)) ty++; } G.P.x = tx * 16; G.P.y = ty * 16 - 22; G.P.g = true; starts = (at || [0, 60, 120, 180]).map(T => ({ p: clone(G.P), T })); }
      for (let si = Math.max(0, only); si < (only >= 0 ? only + 1 : L.segs.length - 1); si++) {
        const s = L.segs[si], x1 = (s.x + s.w) * 16, tapes = L.ents.filter(e => e.k === 'T' && e.seg === s).map(e => ({ x: e.tx * 16, y: e.ty * 16, w: 16, h: 16, ok: 0 }));
        const dyn = s.zap || s.tide || s.rows.some(r => /[MNL123JZ]/.test(r)); const per = s.zap ? 960 : s.tide ? 360 : s.rows.some(r => /[MNLJZ]/.test(r)) ? 960 : 240, seen = new Set(), q = []; for (const st of starts) q.push(st); const next = []; let n = 0;
        while (q.length && n < 260000) {
          // 浅い順(幅優先)
          const st = q[n++ - 0] || null; if (!st) break; if (n - 1 >= q.length) break;
          for (const a of A) {
            const p = clone(st.p); setP(st.T); let dead = 0, done = 0; const canJ = a.j && !(st.a && st.a.j && st.p.vy < 0);
            for (let f = 0; f < N; f++) { const C = { l: a.l, r: a.r, j: a.j, d: a.d }; if (isStill(p, C)) for (const q of G.pl) q.dx = q.dy = 0; else { G.T++; updatePlats(); } p.step({ l: a.l, r: a.r, j: a.j, jp: f === 0 && a.j && canJ, d: a.d, dp: f === 0 && a.d && !(st.a && st.a.d) }); if (p.hazard() || trapHit(p)) { dead = 1; break; } for (const t of tapes) if (!t.ok && hitBox(t, p)) t.ok = 1; if (p.cx > x1) { done = 1; break; } }
            if (dead) continue; if (done) { if (next.length < 24 && (p.g || next.length < 8)) next.push({ p, T: G.T, a }); continue; } if (p.cx < s.x * 16 - 24) continue;
            const key = (p.x >> 3) + ',' + (p.y >> 3) + ',' + (p.g ? 9 : p.vy >> 1) + ',' + (p.vx > 2 ? 2 : p.vx > .5 ? 1 : p.vx < -2 ? -2 : p.vx < -.5 ? -1 : 0) + ',' + (p.low ? 1 : 0) + (a.j ? 'j' : '') + (L.rwb ? 'w' + p.rw : '') + (dyn ? ',' + ((G.T % per) / 24 | 0) : ''); if (seen.has(key)) continue; seen.add(key); q.push({ p, T: G.T, a });
          }
          if (next.length >= 24 && tapes.every(t => t.ok)) break; if (next.length >= 8 && !tapes.length) break;
        }
        out.push({ seg: si, ok: next.length > 0, tapes: tapes.map(t => t.ok), n, t: next.length ? next[0].T : 0 }); if (!next.length) break; starts = next;
      }
      G.sim = false; return { id: typeof i === 'string' ? i : L.def.id, out, segs: only >= 0 ? 1 : L.segs.length - 1 };
    }, i);
    const ok = r.out.length === r.segs && r.out.every(o => o.ok && o.tapes.every(Boolean)); if (!ok) ng++;
    console.log(`${ok ? 'OK' : 'NG'} ${r.id}  ` + r.out.map(o => `${o.seg}:${o.ok ? 'o' : 'X'}${o.tapes.length ? '[ビデオ ' + o.tapes.map(t => t ? 'o' : 'X').join('') + ']' : ''}(${o.n})`).join(' ') + `  最短 約${Math.round(r.out[r.out.length - 1].t / 60)}秒`);
  }
  await b.close(); process.exit(ng ? 1 : 0);
})();
