'use strict';
/* ============================================================
   ui.js  メニュー画面・字幕
   ============================================================ */
const $ = s => document.querySelector(s);
const ui = $('#ui');
const PROG = {
  sofa: ['予告編', '20年ぶりに見つかったリモコンが動きだす！ ▽まずは歩き方から ▽初共演 全自動洗濯機'],
  ice: ['1', 'すべる床、落ちるつらら ▽将軍が語る 賞味期限のひみつ'],
  fire: ['2', '火柱、コンベア、ようがん風呂 ▽番長のリーゼントは毎朝焼きたて'],
  wind: ['3', '風にのって大ジャンプ ▽首をふって30年 仙人のさとり'],
  elec: ['4', '点滅ブロックと停電の夜 ▽あなたも3秒で温まる'],
  tv: ['5', 'チャンネル争い、ついに決着 ▽録画予約はできません']
};
const fmt = s => Math.floor(s / 60) + '分' + String(Math.floor(s % 60)).padStart(2, '0') + '秒';
const shot = (id, pose) => `<canvas class="px" data-b="${id}" data-p="${pose || 'idle'}"></canvas>`;
const paint = () => ui.querySelectorAll('canvas[data-b]').forEach(c => {
  const id = c.dataset.b, p = c.dataset.p; let s; if (id === 'hero') s = heroSprite(p, c.dataset.pal || 'n', c.dataset.s, SAVE.skin === 'gold' || c.dataset.g); else if (id === 'tape') s = FX.tape(0); else if (id === 'screw') s = FX.screw(0); else s = bossSprite(id, p, 0);
  c.width = s.width; c.height = s.height; const g = c.getContext('2d'); g.drawImage(s, 0, 0); if (c.dataset.sil) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#1a1626'; g.fillRect(0, 0, c.width, c.height); }
});
const screwN = () => `<span class="sc">${shot('screw')}<b>${SAVE.screw}</b></span>`;
const allFour = () => ['ice', 'fire', 'wind', 'elec'].every(k => SAVE.clear[k]);

const SCREENS = {
  title: () => `<section class="title"><h1><small>暴走家電アクション</small>リモブラスト</h1><div class="menu">
    <button class="big" data-a="play">${SAVE.clear.sofa ? 'つづきから' : 'はじめる'}</button><div class="row"><button data-a="help">あそびかた</button><button data-a="opt">せってい</button></div></div></section>`,
  story: () => `<section class="sheet story"><div class="telops">
    <p>ここは 家電シティ。人と家電が なかよく くらす町。</p><p>ところが スマホの時代になり、だれも テレビを 見なくなった。</p><p>いじけた <b>ブラウン大帝</b> は、電波塔から 怪電波を 放ち、町じゅうの家電を 暴走させてしまう！</p><p>とめられるのは、テレビを消せる ただひとりの英雄…</p><p class="em">20年前に ソファのすきまへ 落ちて<br>そのまま忘れられていた リモコン。</p></div>
    <div class="cut">${shot('hero', 'idle0')}${shot('tv', 'fire')}</div><button class="big" data-a="s0">放送開始！</button></section>`,
  select: () => `<section class="sheet paper"><header><h2>本日の番組表</h2><div class="hd">${screwN()}<span class="sc">${shot('tape')}<b>${tapeCount()}</b>/15</span></div></header>
    <ol class="prog">${LEVELS.map((L, i) => {
    const B = BOSS[L.boss], P = PROG[L.id], ok = i === 0 || (SAVE.clear.sofa && (i < 5 || allFour())), cl = SAVE.clear[L.id], tp = (SAVE.tapes[L.id] || []).length, wk = B.weak && SAVE.wp[B.weak];
    return `<li><button class="pg${ok ? '' : ' lock'}" ${ok ? `data-a="s${i}"` : 'data-a="locked"'} style="--c:${L.col}"><span class="chn">${i ? P[0] : '<em>予告</em>'}</span><span class="bd"><span class="tt"><i class="mk">${cl ? '再' : i === 5 ? '終' : '新'}</i>${ok ? L.name : '放送休止中'}</span><span class="ds">${ok ? P[1] : '1〜4ch の番組をすべて見ると 始まります'}</span>${ok && (cl || wk) ? `<span class="st">${cl ? `<b class="rk r${SAVE.rank[L.id]}">${SAVE.rank[L.id]}</b>${fmt(SAVE.best[L.id])}　` : ''}${i ? `ビデオ ${tp}/3` : ''}${wk && !cl ? `<u style="--w:${WPN[B.weak].c}">${WPN[B.weak].key}ボタンが効く</u>` : ''}</span>` : ''}</span><span class="pt"><canvas class="px" data-b="${L.boss}" data-p="${L.boss === 'tv' ? 'fire' : 'idle'}"${ok ? '' : ' data-sil="1"'}></canvas></span></button></li>`;
  }).join('')}${SAVE.end ? `<li><button class="pg" data-a="rush" style="--c:#1a1626"><span class="chn"><em>特番</em></span><span class="bd"><span class="tt"><i class="mk">生</i>ボスラッシュ</span><span class="ds">全ボス連戦！ 回復は少しだけ</span>${SAVE.rush ? `<span class="st">最速 ${fmt(SAVE.rush)}</span>` : ''}</span></button></li>` : ''}</ol>
    <nav class="foot"><button data-a="title">もどる</button><button data-a="shop">でんき屋</button><button data-a="opt">せってい</button></nav></section>`,
  shop: () => `<section class="sheet shop"><header><h2>まちの でんき屋</h2><div class="hd">${screwN()}</div></header><p class="lead">「ネジを もってきな。部品と こうかんだ」</p><ul class="up">${UPG.map(u => { const l = UP(u.id), mx = l >= u.max, c = u.cost[l]; return `<li><div><b>${u.n}</b><span>${u.d}</span>${u.max > 1 ? `<i>${'●'.repeat(l)}${'○'.repeat(u.max - l)}</i>` : ''}</div><button data-a="buy" data-u="${u.id}" ${mx ? 'disabled' : ''} class="${!mx && SAVE.screw < c ? 'poor' : ''}">${mx ? '取付済' : 'ネジ ' + c}</button></li>`; }).join('')}
    <li><div><b>金ピカ塗装</b><span>思い出のビデオ 15本で もらえる（あと ${Math.max(0, 15 - tapeCount())}本）</span></div><button data-a="skin" ${tapeCount() < 15 ? 'disabled' : ''}>${SAVE.skin === 'gold' ? 'はずす' : 'ぬる'}</button></li></ul><nav class="foot"><button data-a="select">番組表へ</button></nav></section>`,
  opt: () => { const o = SAVE.opt, tg = (k, n, d) => `<label class="tg"><span><b>${n}</b>${d ? `<small>${d}</small>` : ''}</span><input type="checkbox" id="o-${k}" data-o="${k}" ${o[k] ? 'checked' : ''}><i></i></label>`; return `<section class="sheet"><header><h2>せってい</h2></header><div class="opts">
    <fieldset><legend>むずかしさ</legend><div class="seg">${Object.entries(DIFF).map(([k, d]) => `<button data-a="diff" data-v="${k}" aria-pressed="${o.diff === k}">${d.n}</button>`).join('')}</div><small>${{ easy: '受けるダメージが半分。落ちてもほとんど減りません。', normal: '標準。穴やトゲは体力が減って その場から再開。', hard: 'ダメージ1.5倍。穴・トゲは一発アウト。' }[o.diff]}</small></fieldset>
    ${tg('auto', 'オートチャージ', '撃たずに待つだけでパワーがたまる')}<label class="rg"><b>音楽</b><input type="range" id="o-bgm" min="0" max="10" value="${o.bgm}" data-r="bgm"></label><label class="rg"><b>効果音</b><input type="range" id="o-se" min="0" max="10" value="${o.se}" data-r="se"></label>${tg('vib', '振動', '対応するスマホのみ')}${tg('shake', '画面のゆれ')}${tg('crt', 'ブラウン管の走査線')}
    ${document.fullscreenEnabled ? '<button data-a="full" class="full">全画面の切りかえ</button>' : ''}<button class="del" data-a="del">セーブデータを消す</button></div><nav class="foot"><button data-a="optback">とじる</button></nav></section>`; },
  help: () => `<section class="sheet help"><header><h2>あそびかた</h2></header><dl>
    <div><dt>移動</dt><dd>左の ◀ ▶ を 親指ですべらせる</dd></div><div><dt>ジャンプ</dt><dd>長く押すほど高い。壁に向かって押しながらだと <b>壁キック</b></dd></div><div><dt>ショット</dt><dd>タップで連射。少し待つとパワーがたまり <b>特大ショット</b></dd></div><div><dt>ダッシュ</dt><dd>せまいすきまをくぐる。ダッシュ中のジャンプは <b>大ジャンプ</b></dd></div><div><dt>4色ボタン</dt><dd>ボスを倒すと使える武器。もう一度押すと通常ショットにもどる。武器のエネルギーは少しずつ回復</dd></div><div><dt>弱点</dt><dd>ボスには それぞれ苦手な色がある。火は風に、風は電気に、電気は氷に、氷は火に弱い</dd></div><div><dt>キーボード</dt><dd>← → 移動 / Z ジャンプ / X ショット / C ダッシュ / 1〜4 武器 / P ポーズ</dd></div></dl><p class="tip">横持ちでも遊べます。スマホのホーム画面に追加すると、広い画面で遊べます。</p><nav class="foot"><button data-a="title">とじる</button></nav></section>`,
  pause: () => `<section class="pop"><h2>一時停止</h2><p>${G.L.def.name}</p><button class="big" data-a="resume">つづける</button><button data-a="retry">チェックポイントから</button><button data-a="opt">せってい</button><button data-a="quit">番組表へもどる</button></section>`,
  result: d => `<section class="sheet res" style="--c:${d.def.col}"><h2>${d.boss.name} を とめた！</h2><div class="rkw"><b class="rank r${d.rk}">${d.rk}</b><ul><li><span>タイム</span><b>${fmt(d.sec)}${d.rec ? '<em>最速</em>' : ''}</b></li><li><span>うけたダメージ</span><b>${d.r.dmg}</b></li><li><span>やられた回数</span><b>${d.r.miss}</b></li><li><span>ネジ</span><b>${d.r.screw} <em>+${d.bonus}</em></b></li>${d.def.ch ? `<li><span>ビデオ</span><b>${(SAVE.tapes[d.def.id] || []).length}/3</b></li>` : ''}</ul></div>
    ${d.fresh ? `<div class="wpn" style="--w:${WPN[d.fresh].c}"><canvas class="px" data-b="hero" data-p="idle0" data-pal="${d.fresh}" data-s="1"></canvas><div><small>${WPN[d.fresh].key}ボタンに 新チャンネル</small><b>${WPN[d.fresh].n}</b><p>${WPN[d.fresh].d}</p></div></div>` : ''}${d.fresh && allFour() ? '<p class="em">1〜4ch 制覇！ <b>5ch ブラウン電波塔</b> の放送が はじまった！</p>' : ''}<nav class="foot"><button class="big" data-a="select">番組表へ</button></nav></section>`,
  rush: d => `<section class="sheet res" style="--c:#f6bd12"><h2>ボスラッシュ 完走！</h2><div class="rkw"><ul><li><span>タイム</span><b>${fmt(d.sec)}${d.rec ? '<em>最速</em>' : ''}</b></li><li><span>やられた回数</span><b>${d.miss}</b></li><li><span>ごほうび</span><b>ネジ +150</b></li></ul></div><nav class="foot"><button class="big" data-a="select">番組表へ</button></nav></section>`,
  ending: d => `<section class="sheet story end"><div class="cut">${shot('hero', 'win')}${shot('tv', 'off')}</div><div class="telops"><p>プツン。</p><p>テレビの消えた町に、ひさしぶりの 静けさが もどった。</p><p>大帝「…ワシは さびしかったのだ。むかしは みんな ワシの前に 集まって わらっておったのに」</p><p>リモは だまって 電源ボタンを おした。画面には 今日の 夕やけ。冷蔵庫も トースターも 扇風機も レンジも、ソファに ならんで すわった。</p><p class="em">それから 家電シティでは、週にいちど みんなで テレビを見る。<br>チャンネルは、じゃんけんで きめている。</p><p class="credit">おしまい　ランク <b class="rk r${d.rk}">${d.rk}</b>　${fmt(d.sec)}</p>${d.first ? '<p class="credit">特番 <b>ボスラッシュ</b> が 番組表に 追加された！</p>' : ''}</div><button class="big" data-a="select">番組表へ</button></section>`
};
let cur = '', back = 'title';
function showUI(n, d) { cur = n || ''; document.body.dataset.ui = cur; if (!n) { ui.innerHTML = ''; document.body.dataset.st = G.st; return; } document.body.dataset.st = G.st; ui.innerHTML = SCREENS[n](d); ui.scrollTop = 0; paint(); }
function goTitle() { G.st = 'title'; G.L = null; telop(null); showUI('title'); layout(); Snd.play('title'); }
function goSelect() { G.st = 'title'; G.L = null; G.offQ = 0; document.body.classList.remove('offq'); telop(null); showUI('select'); layout(); Snd.play('select'); }
ui.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b) return; Snd.init(); const a = b.dataset.a, ok = () => Snd.sfx('ui');
  if (a === 'play') { ok(); if (SAVE.clear.sofa) goSelect(); else if (SAVE.seen) goSelect(); else { SAVE.seen = 1; persist(); showUI('story'); } }
  else if (/^s\d$/.test(a)) startLevel(+a[1]); else if (a === 'rush') startRush(); else if (a === 'locked') { Snd.sfx('no'); b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); }
  else if (a === 'select') { ok(); goSelect(); } else if (a === 'title') { Snd.sfx('back'); goTitle(); } else if (a === 'shop') { ok(); showUI('shop'); } else if (a === 'help') { ok(); showUI('help'); }
  else if (a === 'opt') { ok(); back = cur; showUI('opt'); } else if (a === 'optback') { Snd.sfx('back'); showUI(back); }
  else if (a === 'diff') { SAVE.opt.diff = b.dataset.v; persist(); ok(); const y = ui.scrollTop; showUI('opt'); ui.scrollTop = y; }
  else if (a === 'buy') { const u = UPG.find(q => q.id === b.dataset.u), l = UP(u.id), c = u.cost[l]; if (l < u.max && SAVE.screw >= c) { SAVE.screw -= c; SAVE.up[u.id] = l + 1; persist(); Snd.sfx('buy'); const y = ui.querySelector('.up').scrollTop; showUI('shop'); ui.querySelector('.up').scrollTop = y; } else Snd.sfx('no'); }
  else if (a === 'full') { ok(); try { const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); if (p) p.catch(() => { }); } catch (_) { } }
  else if (a === 'skin') { SAVE.skin = SAVE.skin === 'gold' ? '' : 'gold'; persist(); Snd.sfx('get'); showUI('shop'); }
  else if (a === 'del') { if (b.dataset.sure) { try { localStorage.removeItem(KEY); } catch (_) { } const o = SAVE.opt; Object.assign(SAVE, { clear: {}, wp: {}, screw: 0, up: {}, tapes: {}, best: {}, rank: {}, seen: 0, end: 0, rush: 0, skin: '' }); SAVE.opt = o; persist(); Snd.sfx('off'); goTitle(); } else { b.dataset.sure = 1; b.textContent = 'もう一度押すと 本当に消えます'; Snd.sfx('no'); } }
  else if (a === 'resume') togglePause(); else if (a === 'retry') { ok(); G.st = 'play'; showUI(null); G.run.miss++; retry(); } else if (a === 'quit') { Snd.sfx('back'); SAVE.screw += G.run.screw; persist(); goSelect(); }
});
ui.addEventListener('input', e => { const t = e.target; if (t.dataset.o) { SAVE.opt[t.dataset.o] = t.checked; Snd.sfx('ui'); if (t.dataset.o === 'vib') buzz(40); applyOpt(); } else if (t.dataset.r) { SAVE.opt[t.dataset.r] = +t.value; applyOpt(); if (t.dataset.r === 'se') Snd.sfx('coin'); } persist(); });
function applyOpt() { Snd.vb = SAVE.opt.bgm / 10; Snd.vs = SAVE.opt.se / 10; Snd.vol(); document.body.classList.toggle('crt', SAVE.opt.crt); }

/* ---- 画面内の字幕 ---- */
let tT, bT; function toast(s, n = 130) { if (G.sim) return; const t = $('#toast'); t.textContent = s; t.classList.add('on'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('on'), n * 1000 / 60); }
function banner(a, b) { const t = $('#banner'); t.innerHTML = '<b></b><span></span>'; t.firstChild.textContent = a; t.lastChild.textContent = b; t.className = 'on'; clearTimeout(bT); bT = setTimeout(() => t.className = '', 2300); }
let pT; function telop(s, k, n, D) { const t = $('#telop'); clearTimeout(pT); if (!s) { t.className = ''; return; } t.textContent = ''; if (D) { const h = document.createElement('small'); h.textContent = D.role; const b = document.createElement('b'); b.textContent = D.name; const d = document.createElement('div'); d.append(h, b); t.append(d); } const p = document.createElement('p'); p.textContent = s; t.append(p); t.className = 'on ' + k; if (n) pT = setTimeout(() => t.className = '', n * 1000 / 60); }
function updateColors() { document.querySelectorAll('#colors .cb').forEach((b, i) => { const k = WK[i]; b.classList.toggle('own', !!SAVE.wp[k]); b.classList.toggle('sel', !!G.P && G.P.wpn === k); b.querySelector('i').textContent = SAVE.wp[k] ? { ice: '氷', fire: 'パン', wind: '竜巻', elec: '稲妻' }[k] : '―'; }); }

/* ---- 起動 ---- */
cv = $('#cv'); g2 = cv.getContext('2d'); setupPad(); applyOpt(); updateColors(); showUI('title'); layout(); Snd.play('title');
addEventListener('resize', layout); addEventListener('orientationchange', () => setTimeout(layout, 250)); for (const ev of ['pointerdown', 'touchend', 'keydown']) addEventListener(ev, () => Snd.init(), { passive: true });
requestAnimationFrame(t => { last = t; frame(t); });
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && window.top === window) navigator.serviceWorker.register('sw.js').catch(() => { });
