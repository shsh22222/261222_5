// ステージ地図の書式チェック: node tools/check-levels.js
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../js/levels.js'), 'utf8');
const { LEVELS, parseMap } = new Function(src + ';return {LEVELS,parseMap}')();
let bad = 0;
for (const L of LEVELS) {
  let tapes = 0, w = 0;
  L.segs.forEach((s, i) => {
    const m = parseMap(s.m), raw = s.m.replace(/^\n/, '').split('\n'); w += m.w; tapes += (s.m.match(/T/g) || []).length;
    const lens = new Set(raw.map(r => r.length)); if (lens.size > 1) { bad++; console.log(`${L.id} seg${i}: 幅が不ぞろい ${raw.map(r => r.length).join(',')}`); }
    if ((m.h - 13) % 13 && m.h !== 22) { bad++; console.log(`${L.id} seg${i}: 高さ ${m.h}`); }
    // 前後の床の段差が合っているか
    if (i) { const p = L.segs[i - 1], pm = parseMap(p.m); const open = (mm, c, y) => new Set(mm.rows.map((r, k) => '#i<>^v'.includes(r[c]) ? null : k + y).filter(v => v !== null)); const a = open(pm, pm.w - 1, p.y), b = open(m, 0, s.y); const both = [...a].filter(v => b.has(v)); if (both.length < 3) { bad++; console.log(`${L.id} seg${i - 1}->${i}: 出入口が ${both.length} 行しか重ならない`); } }
  });
  console.log(`${L.id}: 横 ${w} タイル / ビデオ ${tapes} 本`);
}
process.exit(bad ? 1 : 0);
