// 実際のタッチ操作とゲームの流れを確かめる (要: python3 -m http.server 8123)
// node tools/test-play.js [touch|flow|last|wpn|new|deep]  … 省略するとすべて順に実行
const { chromium } = require('playwright'); const part = process.argv[2] || 'all', on = p => part === 'all' || part === p; let ng = 0; const ck = (n, v, x = '') => { if (!v) ng++; console.log((v ? 'OK ' : 'NG ') + n, x); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), pg = await ctx.newPage(); pg.on('pageerror', e => { ng++; console.log('ERR', e.message); });
  await pg.goto('http://localhost:8123/index.html'); await pg.waitForTimeout(500); const cdp = await ctx.newCDPSession(pg); let pts = [];
  const send = type => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(p => ({ x: p.x, y: p.y, id: p.id })) }), down = async (id, x, y) => { pts.push({ id, x, y }); await send('touchStart'); }, move = async (id, x, y) => { const p = pts.find(q => q.id === id); p.x = x; p.y = y; await send('touchMove'); }, up = async id => { pts = pts.filter(p => p.id !== id); await send('touchEnd'); };
  const at = async s => { const r = await pg.locator(s).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; }, st = (f, a) => pg.evaluate(f, a), w = n => pg.waitForTimeout(n);
  if (on('touch')) {
  await pg.tap('[data-a=play]'); ck('初回はストーリー', await st(() => cur === 'story')); await pg.tap('[data-a=s0]'); await w(800); ck('予告編が始まる', await st(() => G.st === 'play' && G.L.def.id === 'sofa'));
  const R = await at('#rocker'), J = await at('#b-j'), Sh = await at('#b-s'), D = await at('#b-d'); const x0 = await st(() => G.P.x);
  await down(1, R[0] + 40, R[1]); await w(300); const x1 = await st(() => G.P.x); ck('右を押すと進む', x1 > x0 + 10, `${x0.toFixed(0)}→${x1.toFixed(0)}`);
  await down(2, ...J); await w(120); ck('歩きながらジャンプ', await st(() => G.P.vy < 0 || !G.P.g)); await down(3, ...Sh); await w(60); ck('さらに同時にショット', await st(() => G.ps.length > 0)); await up(3); await up(2);
  await move(1, R[0] - 40, R[1]); await w(260); ck('指をすべらせて反転', await st(() => G.P.dir === -1)); await up(1); await w(120); ck('離すと止まる', await st(() => !Input.pad.l && !Input.pad.r));
  await st(() => { G.P.x = 40; G.P.y = 100; }); await w(500); await down(4, ...D); await w(60); ck('ダッシュ', await st(() => G.P.low)); await up(4); await w(600);
  const mid = [(J[0] + Sh[0]) / 2, (J[1] + Sh[1]) / 2]; await down(5, ...mid); await w(50); ck('間を押すと同時押し', await st(() => Input.pad.j && Input.pad.s)); await up(5);
  await w(200); await st(() => { G.ps = []; window.__n = 0; const f = Player.prototype.shoot; Player.prototype.shoot = function (l) { window.__n++; f.call(this, l); }; }); await down(6, ...Sh); await w(900); await up(6); const n = await st(() => __n); ck('押しっぱなしで連射', n >= 4, n + '発'); await w(1100); ck('離すとパワーがたまる', await st(() => G.P.level() === 2));
  { // 配置: どの画面・設定でも 移動と右手が重ならず、はみ出さない
    const bad = []; for (const [W, H] of [[320, 568], [360, 640], [375, 667], [390, 844], [430, 932], [568, 320], [667, 375], [844, 390]]) { await pg.setViewportSize({ width: W, height: H }); await w(150); for (const z of [-2, 0, 3]) for (const u of [-2, 0, 4]) for (const f of [false, true]) { const e = await st(([z, u, f]) => { Object.assign(SAVE.opt, { bsz: z, bup: u, flip: f }); applyOpt(); const R = q => document.querySelector(q).getBoundingClientRect(), r = R('#rocker'), p = R('#pad'), b = ['#b-d', '#b-s', '#b-j'].map(R), er = [], top = R('#lcd').height ? R('#lcd').bottom : document.body.classList.contains('port') ? R('#top').bottom : p.top;
      const gap = f ? r.left - Math.max(...b.map(x => x.right)) : Math.min(...b.map(x => x.left)) - r.right; if (gap < 18) er.push('左右のすき間' + gap.toFixed(0)); for (const x of [r, ...b]) if (x.left < 4 || x.right > innerWidth - 4 || x.bottom > innerHeight - 4 || x.top < top + 2) er.push('はみ出し' + [x.left, x.top, x.right, x.bottom].map(Math.round)); if (b[0].width < 53) er.push('小さい' + b[0].width.toFixed(0));
      for (let i = 0; i < 3; i++) for (let j = 0; j < i; j++) { const c = x => [x.left + x.width / 2, x.top + x.height / 2], [a, d] = [c(b[i]), c(b[j])], g = Math.hypot(a[0] - d[0], a[1] - d[1]) - b[i].width / 2 - b[j].width / 2; if (g < 4 || g > 12) er.push('ボタン間' + g.toFixed(1)); } const t = R('#top'); if (!document.body.classList.contains('port') && [r, ...b].some(x => x.right > t.left && x.left < t.right && x.bottom > t.top && x.top < t.bottom)) er.push('色ボタンと重なる'); return er; }, [z, u, f]); if (e.length) bad.push(`${W}x${H} 大${z} 高${u} ${f ? '逆' : ''}: ${e.join(' ')}`); } }
    ck('8画面×設定18とおりで 重なり・はみ出しなし', !bad.length, bad.slice(0, 12).join('\n   ')); await st(() => { Object.assign(SAVE.opt, { bsz: 0, bup: 0, flip: false }); applyOpt(); }); await pg.setViewportSize({ width: 390, height: 844 }); await w(200);
    const r = await st(() => document.querySelector('#rocker').getBoundingClientRect().toJSON()); let miss = 0; for (const fx of [.02, .2, .8, .98]) for (const fy of [.1, .5, .9]) { await down(9, r.left + r.width * fx, r.top + r.height * fy); await w(20); if (!await st(k => Input.pad[k] === true && !Input.pad.s && !Input.pad.j && !Input.pad.d, fx < .5 ? 'l' : 'r')) miss++; await up(9); } ck('移動パッドの はしまで 移動だけが反応', !miss, miss + 'か所');
    for (const [n, k] of [['#b-d', 'd'], ['#b-s', 's'], ['#b-j', 'j']]) { await down(9, ...await at(n)); await w(30); ck(n + ' のまん中は その1つだけ', await st(k => ['d', 's', 'j'].every(q => !!Input.pad[q] === (q === k)), k)); await up(9); }
  }
  await st(() => { SAVE.opt.flip = true; applyOpt(); }); const RF = await at('#rocker'); await down(7, RF[0] - 40, RF[1]); await w(80); ck('左右入れかえでも移動できる', RF[0] > 195 && await st(() => Input.pad.l === true)); await up(7); const JF = await at('#b-j'); await down(8, ...JF); await w(50); ck('左右入れかえでもジャンプ', JF[0] < 195 && await st(() => Input.pad.j === true)); await up(8); await st(() => { SAVE.opt.flip = false; applyOpt(); });
  await pg.tap('#power'); await w(80); ck('電源ボタンで一時停止', await st(() => G.st === 'pause')); await pg.tap('[data-a=resume]'); await w(80); ck('再開', await st(() => G.st === 'play'));
  }
  if (on('flow')) {
  await st(() => { SAVE.seen = 1; startLevel(0); }); await w(500); const R = await at('#rocker');
  // チェックポイント → 死亡 → 復活
  await st(() => { const c = G.traps.find(t => t.k === 'C'); G.P.x = c.x - 6; G.P.y = c.y - 24; G.en = []; camera(true); }); await w(300); ck('コンセントで記録', await st(() => !!G.run.cp)); await st(() => { G.P.inv = 0; G.P.hp = 1; G.P.hurt(9); }); await w(3000); ck('やられても記録地点から再開', await st(() => !G.P.dead && Math.abs(G.P.cx - G.run.cp.x) < 40 && G.run.miss === 1));
  // 落下
  await st(() => { G.en = []; G.P.x = (G.L.segs[2].x + 17.5) * 16; G.P.y = 170; G.P.inv = 0; }); await w(900); ck('穴に落ちてもその場で復帰', await st(() => !G.P.dead && G.P.hp < G.P.max && G.P.y < 170));
  // ボスを倒してクリア
  await st(() => { G.P.x = G.L.A.x0 - 30; G.P.y = G.L.A.y - 22; G.god = 1; }); await down(1, R[0] + 40, R[1]); await pg.waitForFunction(() => G.bs === 'talk', null, { timeout: 9000 }); await up(1); await pg.waitForFunction(() => G.bs === 'fight', null, { timeout: 9000 }); ck('ボス戦開始', true); await st(() => { G.boss.hp = 1; G.boss.inv = 0; hurtBoss(G.boss, 1, { k: 's0' }); });
  await pg.waitForFunction(() => cur === 'result', null, { timeout: 12000 }); ck('クリア画面とセーブ', await st(() => !!JSON.parse(localStorage.getItem(KEY)).clear.sofa)); await pg.tap('[data-a=select]'); await w(200); ck('番組表へ', await st(() => cur === 'select'));
  await pg.tap('[data-a=locked]'); ck('最終面はまだ入れない', await st(() => cur === 'select')); await pg.reload(); await w(500); ck('再読み込みしても続きから', (await pg.textContent('[data-a=play]')) === 'つづきから');
  }
  if (on('last')) {
  // 最終ボス: 第2形態 → 電源OFF → エンディング
  await st(() => { startLevel(5, { arena: 1 }); G.god = 1; }); await w(300); await st(() => { G.boss = new Boss('tv'); G.bs = 'fight'; G.L.shut = true; G.boss.hp = 1; G.boss.update(); hurtBoss(G.boss, 1, { k: 's0' }); }); await pg.waitForFunction(() => G.bs === 'fight' && G.boss.phase === 2, null, { timeout: 14000 }); ck('大帝が第2形態に', true); await st(() => { G.boss.hp = 1; G.boss.inv = 0; hurtBoss(G.boss, 1, { k: 's0' }); }); await w(400); ck('とどめは電源ボタン', await st(() => !!G.offQ)); await pg.touchscreen.tap(...await at('#power')); await pg.waitForFunction(() => cur === 'ending', null, { timeout: 9000 }); ck('エンディング', true);
  }
  if (on('wpn')) {
  const r = await st(() => { // 描画なしで直接まわす
    const o = {}, go = (k, n, c) => { for (let i = 0; i < n; i++) step(); }; SAVE.wp = { ice: 1, fire: 1, wind: 1, elec: 1 }; Input.poll = () => ({}); const fresh = k => { startLevel(1); G.st = 'x'; G.wipe = null; G.en = []; const e = spawnEnemy(k, G.P.cx + 60, G.P.y + 22, 0); go(0, 3); return e; };
    let e = fresh('b'); setWeaponRaw('ice'); G.P.special(); go(0, 20); o['アイスロックで凍る'] = e.fz > 0; G.P.x = e.x; G.P.y = e.y - 40; G.P.vy = 0; go(0, 30); o['凍った敵に乗れる'] = G.P.g && Math.abs(G.P.y + G.P.h - e.y) < 2; G.it = []; shatter(e, { d: 1 }); o['くだける'] = e.dead === 1 && G.it.length >= 2;
    e = fresh('p'); setWeaponRaw('fire'); e.hp = 3; G.P.special(); for (let i = 0; i < 60 && !e.dead; i++) step(); o['バーストトーストが爆発'] = G.ps.length === 0;
    e = fresh('b'); setWeaponRaw('wind'); G.P.y -= 30; G.P.g = false; G.P.vy = 1; G.P.special(); o['ツイスターで浮く'] = G.P.vy < -4; go(0, 5);
    e = fresh('d'); const e2 = spawnEnemy('b', G.P.cx + 110, G.P.y + 22, 0); setWeaponRaw('elec'); G.P.special(); o['サンダーが次の敵へ伝わる'] = e.dead === 1 && e2.hp <= 0;
    const W = { reizo: 'fire', toast: 'wind', sen: 'elec', chin: 'ice' }; let ok = true; [1, 2, 3, 4].forEach(i => { startLevel(i, { arena: 1 }); G.st = 'x'; const id = LEVELS[i].boss; G.boss = new Boss(id); G.bs = 'fight'; const h = G.boss.hp; hurtBoss(G.boss, 2, { k: W[id] }); ok = ok && h - G.boss.hp === 7; const b = new Boss(id); G.boss = b; hurtBoss(b, 2, { k: W[id] === 'ice' ? 'fire' : 'ice' }); ok = ok && b.max - b.hp === 2; }); o['4ボスの弱点だけ大ダメージ'] = ok;
    startLevel(1); const n = G.L.grid.filter(c => c === 'I').length, t = G.L.grid.indexOf('I'), tx = t % G.L.W, ty = Math.floor(t / G.L.W) + G.L.r0; breakTile(tx, ty, { d: 1 }); o['氷ブロックがこわれる'] = G.L.grid.filter(c => c === 'I').length === n - 1;
    startRush(); G.st = 'x'; const seen = []; for (let k = 0; k < 5; k++) { seen.push(G.L.def.id); G.bs = 'won'; if (k < 4) finish(); } finish(); o['ボスラッシュが5連戦で完走'] = seen.join() === 'ice,fire,wind,elec,tv' && cur === 'rush'; function setWeaponRaw(k) { G.P.wpn = k; G.P.zapT = 0; } return o;
  }); for (const k in r) ck(k, r[k]);
  }
  if (on('new')) {
  const r = await st(() => { // ジャストよけ・視聴率・ゴールデンタイム・せまる仕掛け
    const o = {}, go = n => { for (let i = 0; i < n; i++) step(); }, put = (i, si, dx, row) => { startLevel(i); G.st = 'x'; G.wipe = null; G.god = 0; G.en = []; const s = G.L.segs[si]; G.P.x = (s.x + dx) * 16; G.P.y = (s.y + row) * 16 - 22; G.P.sx = G.P.x; G.P.sy = G.P.y; Input.poll = () => ({}); camera(true); go(3); return s; };
    const ray = () => shoot('ray', G.P.cx + 40, G.P.y + 16, -4, 0, { w: 9, h: 9, l: 70, d: 3 });
    put(0, 3, 1, 10); let mv = 0; Input.poll = () => ({ r: 1, d: 1, dp: G.T % 40 === 0 }); for (let i = 0; i < 200; i++) { const x = G.P.x; step(); mv = Math.max(mv, G.P.x - x); } o['ダッシュのあと 走りつづけても 速くなりすぎない'] = mv <= PH.DASH + .01;
    put(0, 4, 2, 13); G.P.x = (G.L.segs[4].x + 5) * 16; for (let i = 0; i < 900; i++) { const w = G.P.wall; Input.poll = () => ({ r: 1, j: 1, jp: G.T % 9 === 0 }); step(); } o['縦穴の上から 外へ出られない'] = G.P.y >= G.L.segs[4].y * 16 - 31;
    put(0, 1, 3, 10); ray(); go(20); o['よけないと くらう'] = G.P.hp === G.P.max - 3;
    put(0, 1, 3, 10); ray(); go(3); Input.poll = () => ({ d: 1, dp: 1 }); go(1); Input.poll = () => ({}); go(14); o['直前のダッシュで ジャストよけ'] = G.P.hp === G.P.max && G.run.just === 1 && G.focus > 0 && G.P.level() === 2 && G.rt >= 16;
    put(0, 1, 3, 10); Input.poll = () => ({ d: 1, dp: 1 }); go(1); Input.poll = () => ({}); go(13); shoot('ray', G.P.cx + 8, G.P.y + 6, -4, 0, { w: 9, h: 9, l: 70, d: 3 }); go(3); o['早すぎるダッシュは くらう'] = G.P.hp < G.P.max && G.run.just === 0;
    put(0, 1, 3, 10); for (let i = 0; i < 3; i++) hurtFoe(spawnEnemy('b', G.P.cx + 60, G.P.y + 22, 0), 9, { k: 's0', d: 1 }); const a = G.rt; G.P.hurt(1, 0); o['倒すと上がり くらうと下がる'] = a > 20 && G.rt < a && G.combo === 0;
    put(0, 1, 3, 10); rate(100); const e = spawnEnemy('W', G.P.cx, G.P.y + 22, 0), h = G.P.hp; go(30); G.P.fire({ s: 1, sp: 1 }); o['ゴールデンタイムは無敵で特大'] = G.gold > 0 && e.dead === 1 && G.P.hp === h && G.ps.some(s => s.k === 's2'); go(700); o['時間で終わる'] = G.gold === 0 && G.rt <= 21;
    let s = put(2, 6, 3, 36); go(200); const still = !G.rise; G.P.x = (s.x + 2) * 16; G.P.y = (s.y + 30) * 16 - 22; go(2); const p0 = G.rise && G.rise.p; go(140); o['溶岩は登りはじめてから上がる'] = still && !!p0 && G.rise.p < p0 - 20; for (let i = 0; i < 900 && G.run.dmg === 0; i++) step(); const back = G.rise.p; o['溶岩でダメージ、押しもどされる'] = G.run.dmg > 0 && back > G.P.y + 22 + 60;
    s = put(1, 4, 5, 10); go(60); const x0 = G.rise.p; go(60); o['なだれが追ってくる'] = G.rise.p > x0; const w0 = G.run.dmg; go(500); o['止まると なだれに のまれる'] = G.run.dmg > w0;
    s = put(5, 4, 5, 10); const th = new Set(); for (let i = 0; i < 960; i++) { step(); th.add(viewTheme()); G.P.x = (s.x + 5) * 16; G.P.hp = G.P.max; } o['ザッピング回廊で4つの世界が回る'] = ['ice', 'fire', 'wind', 'elec'].every(k => th.has(k));
    let ok = 1, seen = []; for (const i of [0, 1, 2, 3, 4]) { startLevel(i, { arena: 1 }); G.st = 'x'; G.wipe = null; G.god = 1; G.L.shut = true; const b = G.boss = new Boss(LEVELS[i].boss); b.hp = Math.floor(b.max / 2) - 1; G.bs = 'fight'; let guard = 0; for (let f = 0; f < 1600; f++) { step(); if (b.guard) { guard++; const h = b.hp; if (hurtBoss(b, 9, { k: 's2' }) !== 'block' || b.hp !== h) ok = 0; } G.P.x = clamp(G.P.x, G.L.A.x0, G.L.A.x1 - 12); } if (!b.mad || !guard || !Number.isFinite(b.x + b.y) || b.y + b.h > G.L.A.y + 1) { ok = 0; seen.push(b.id); } } o['5ボスとも半分で本気モード'] = !!ok; if (!ok) o['  対象 ' + seen] = false; return o;
  }); for (const k in r) ck(k, r[k]);
  }
  if (on('deep')) {
  await st(() => { SAVE.clear = { sofa: 1 }; goSelect(); }); ck('最初は放送準備中', await st(() => !document.querySelector('[data-a=deep]'))); await st(() => { SAVE.clear.ice = 1; SAVE.wp.ice = 1; goSelect(); }); await pg.tap('[data-a=daily]'); await w(700); ck('日替わりの特番が始まる', await st(() => G.st === 'play' && G.run.deep.daily && !!G.L.segs));
  const same = await st(() => { const f = () => JSON.stringify(deepDef({ seed: 777, n: 5, perks: {}, used: [] }).segs); return f() === f(); }); ck('同じ種なら同じ地形', same);
  const goal = () => st(() => { G.god = 1; const t = G.traps.find(t => t.k === '@'); G.P.x = t.x - 6; G.P.y = t.y - 24; camera(true); }); await goal(); await pg.waitForFunction(() => cur === 'pick', null, { timeout: 6000 }); ck('ゴールで3択', await pg.locator('.card').count() === 3); const k = await pg.locator('.card').first().getAttribute('data-k'); await pg.locator('.card').first().tap(); await w(400); ck('マークがついて次の枠へ', await st(k => G.st === 'play' && G.run.deep.n === 2 && PK(k) === 1, k).catch(() => false) || await pg.evaluate(k => G.st === 'play' && G.run.deep.n === 2 && PK(k) === 1, k));
  await st(() => { G.run.deep.n = 4; loadDeep(G.P); }); await pg.waitForFunction(() => G.bs === 'fight', null, { timeout: 15000 }); ck('4枠目はボス', true); await st(() => { G.god = 1; G.boss.hp = 1; G.boss.inv = 0; G.boss.guard = 0; hurtBoss(G.boss, 1, { k: 's0' }); }); await pg.waitForFunction(() => cur === 'pick', null, { timeout: 12000 }); ck('ボスのあとも3択', true); await pg.locator('.card').first().tap(); await w(500);
  await st(() => { G.god = 0; G.P.spare = 0; G.P.inv = G.P.gi = 0; G.gold = 0; G.P.hp = 1; G.P.hurt(9); }); await pg.waitForFunction(() => cur === 'deepend', null, { timeout: 7000 }); ck('やられたら結果画面と記録', await st(() => JSON.parse(localStorage.getItem(KEY)).daily.n === 5)); ck('共有文に枠と視聴率', /第5枠.*視聴率/s.test(await st(() => shareText(lastEnd)))); await pg.tap('[data-a=select]'); await w(200); ck('番組表へもどる', await st(() => cur === 'select'));
  }
  await b.close(); console.log(ng ? `失敗 ${ng} 件` : part + ': すべて成功'); process.exit(ng ? 1 : 0);
})().catch(e => { console.log('ERR', e.message.split('\n')[0]); process.exit(1); });
