// 実際のタッチ操作とゲームの流れを確かめる (要: python3 -m http.server 8123)
// node tools/test-play.js [touch|flow|last|wpn]  … 省略するとすべて順に実行
const { chromium } = require('playwright'); const part = process.argv[2] || 'all', on = p => part === 'all' || part === p; let ng = 0; const ck = (n, v, x = '') => { if (!v) ng++; console.log((v ? 'OK ' : 'NG ') + n, x); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), pg = await ctx.newPage(); pg.on('pageerror', e => { ng++; console.log('ERR', e.message); });
  await pg.goto('http://localhost:8123/index.html'); await pg.waitForTimeout(500); const cdp = await ctx.newCDPSession(pg); let pts = [];
  const send = type => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(p => ({ x: p.x, y: p.y, id: p.id })) }), down = async (id, x, y) => { pts.push({ id, x, y }); await send('touchStart'); }, move = async (id, x, y) => { const p = pts.find(q => q.id === id); p.x = x; p.y = y; await send('touchMove'); }, up = async id => { pts = pts.filter(p => p.id !== id); await send('touchEnd'); };
  const at = async s => { const r = await pg.locator(s).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; }, st = f => pg.evaluate(f), w = n => pg.waitForTimeout(n);
  if (on('touch')) {
  await pg.tap('[data-a=play]'); ck('初回はストーリー', await st(() => cur === 'story')); await pg.tap('[data-a=s0]'); await w(800); ck('予告編が始まる', await st(() => G.st === 'play' && G.L.def.id === 'sofa'));
  const R = await at('#rocker'), J = await at('#b-j'), Sh = await at('#b-s'), D = await at('#b-d'); const x0 = await st(() => G.P.x);
  await down(1, R[0] + 40, R[1]); await w(300); const x1 = await st(() => G.P.x); ck('右を押すと進む', x1 > x0 + 10, `${x0.toFixed(0)}→${x1.toFixed(0)}`);
  await down(2, ...J); await w(120); ck('歩きながらジャンプ', await st(() => G.P.vy < 0 || !G.P.g)); await down(3, ...Sh); await w(60); ck('さらに同時にショット', await st(() => G.ps.length > 0)); await up(3); await up(2);
  await move(1, R[0] - 40, R[1]); await w(260); ck('指をすべらせて反転', await st(() => G.P.dir === -1)); await up(1); await w(120); ck('離すと止まる', await st(() => !Input.pad.l && !Input.pad.r));
  await st(() => { G.P.x = 40; G.P.y = 100; }); await w(500); await down(4, ...D); await w(60); ck('ダッシュ', await st(() => G.P.low)); await up(4); await w(600);
  const mid = [(J[0] + Sh[0]) / 2, (J[1] + Sh[1]) / 2]; await down(5, ...mid); await w(50); ck('間を押すと同時押し', await st(() => Input.pad.j && Input.pad.s)); await up(5);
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
  await b.close(); console.log(ng ? `失敗 ${ng} 件` : part + ': すべて成功'); process.exit(ng ? 1 : 0);
})().catch(e => { console.log('ERR', e.message.split('\n')[0]); process.exit(1); });
