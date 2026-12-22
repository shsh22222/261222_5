// 全ステージが「実際の操作と物理」でクリア可能かを探索で確かめる
// 使い方: python3 -m http.server 8123 を起動してから node tools/solve.js [ステージ番号]
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 900, height: 416 } }); pg.on('pageerror', e => console.log('ERR', e.message));
  await pg.goto('http://localhost:8123/index.html'); await pg.waitForTimeout(400); let ng = 0;
  for (const i of process.argv[2] ? process.argv[2].split(',').map(Number) : [0, 1, 2, 3, 4, 5]) {
    const r = await pg.evaluate(i => {
      SAVE.up = {}; SAVE.tapes = {}; startLevel(i); G.st = 'solve'; G.sim = true; G.en = []; const L = G.L, out = [];
      for (let k = 0; k < L.grid.length; k++) if (L.grid[k] === 'I' || L.grid[k] === '*') L.grid[k] = '.';
      const mv = G.pl.slice(), setP = T => { G.T = T; for (const p of mv) { if (p.k === 'M') p.x = p.bx + Math.sin((T + p.ph) * .021) * 44; if (p.k === 'N') p.y = p.by + Math.sin((T + p.ph) * .019) * 48; p.dx = p.dy = 0; } };
      const clone = p => { const q = Object.assign(Object.create(Player.prototype), p); return q; };
      const A = [{ r: 1 }, { r: 1, j: 1 }, { r: 1, d: 1 }, { r: 1, j: 1, d: 1 }, {}, { l: 1 }, { l: 1, j: 1 }, { j: 1 }, { l: 1, d: 1 }, { l: 1, j: 1, d: 1 }], N = 8;
      let starts = [{ p: clone(G.P), T: 0 }];
      for (let si = 0; si < L.segs.length - 1; si++) {
        const s = L.segs[si], x1 = (s.x + s.w) * 16, tapes = L.ents.filter(e => e.k === 'T' && e.seg === s).map(e => ({ x: e.tx * 16, y: e.ty * 16, w: 16, h: 16, ok: 0 }));
        const dyn = s.rows.some(r => /[MN123JZ]/.test(r)); const seen = new Set(), q = []; for (const st of starts) q.push(st); const next = []; let n = 0;
        while (q.length && n < 260000) {
          // 浅い順(幅優先)
          const st = q[n++ - 0] || null; if (!st) break; if (n - 1 >= q.length) break;
          for (const a of A) {
            const p = clone(st.p); setP(st.T); let dead = 0, done = 0; const canJ = a.j && !(st.a && st.a.j && st.p.vy < 0);
            for (let f = 0; f < N; f++) { G.T++; updatePlats(); p.step({ l: a.l, r: a.r, j: a.j, jp: f === 0 && a.j && canJ, d: a.d, dp: f === 0 && a.d && !(st.a && st.a.d) }); if (p.hazard() || trapHit(p)) { dead = 1; break; } for (const t of tapes) if (!t.ok && hitBox(t, p)) t.ok = 1; if (p.cx > x1) { done = 1; break; } }
            if (dead) continue; if (done) { if (next.length < 24 && (p.g || next.length < 8)) next.push({ p, T: G.T, a }); continue; } if (p.cx < s.x * 16 - 24) continue;
            const key = (p.x >> 3) + ',' + (p.y >> 3) + ',' + (p.g ? 9 : p.vy >> 1) + ',' + (p.vx > 2 ? 2 : p.vx > .5 ? 1 : p.vx < -2 ? -2 : p.vx < -.5 ? -1 : 0) + ',' + (p.low ? 1 : 0) + (a.j ? 'j' : '') + (dyn ? ',' + ((G.T % 960) / 24 | 0) : ''); if (seen.has(key)) continue; seen.add(key); q.push({ p, T: G.T, a });
          }
          if (next.length >= 24 && tapes.every(t => t.ok)) break; if (next.length >= 8 && !tapes.length) break;
        }
        out.push({ seg: si, ok: next.length > 0, tapes: tapes.map(t => t.ok), n, t: next.length ? next[0].T : 0 }); if (!next.length) break; starts = next;
      }
      G.sim = false; return { id: L.def.id, out, segs: L.segs.length - 1 };
    }, i);
    const ok = r.out.length === r.segs && r.out.every(o => o.ok && o.tapes.every(Boolean)); if (!ok) ng++;
    console.log(`${ok ? 'OK' : 'NG'} ${r.id}  ` + r.out.map(o => `${o.seg}:${o.ok ? 'o' : 'X'}${o.tapes.length ? '[ビデオ ' + o.tapes.map(t => t ? 'o' : 'X').join('') + ']' : ''}(${o.n})`).join(' ') + `  最短 約${Math.round(r.out[r.out.length - 1].t / 60)}秒`);
  }
  await b.close(); process.exit(ng ? 1 : 0);
})();
