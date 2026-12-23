'use strict';
/* ============================================================
   input.js  タッチ / キーボード / ゲームパッド
   ============================================================ */
const Input = {
  touch: matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window && !matchMedia('(pointer:fine)').matches,
  key: {}, pad: {}, tap: {}, prev: {}, touches: new Map(), ax: 0,
  KEYS: { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', KeyZ: 'j', Space: 'j', ArrowUp: 'j', KeyW: 'j', KeyK: 'j', KeyX: 's', KeyJ: 's', KeyC: 'd', ShiftLeft: 'd', ShiftRight: 'd', KeyL: 'd', Digit1: 'c1', Digit2: 'c2', Digit3: 'c3', Digit4: 'c4', KeyQ: 'cq', KeyE: 'ce', Escape: 'pause', KeyP: 'pause', Enter: 'ok' },
  /* 1フレーム分の入力。短いタップも必ず1回は拾う */
  poll() {
    const g = this.gamepad(), v = k => !!(this.key[k] || this.pad[k] || g[k] || this.tap[k]), c = {}; for (const k of ['l', 'r', 'j', 's', 'd']) c[k] = v(k);
    if (c.l && c.r) c.l = c.r = false; c.jp = c.j && !this.prev.j; c.sp = c.s && !this.prev.s; c.sr = !c.s && this.prev.s; c.dp = c.d && !this.prev.d;
    if (this.tap.j2) c.jp = true; if (this.tap.s2) c.sp = true; if (this.tap.d2) c.dp = true; this.prev = { j: c.j, s: c.s, d: c.d }; this.tap = {}; return c;
  },
  gamepad() {
    const o = {}; let ps = []; try { ps = navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) { } for (const p of ps) { if (!p) continue; const b = i => p.buttons[i] && p.buttons[i].pressed; o.l = b(14) || p.axes[0] < -.4; o.r = b(15) || p.axes[0] > .4; o.j = b(0); o.s = b(2) || b(3); o.d = b(1) || b(5) || b(7); if (b(4) && !this.gq) cycleWeapon(1); this.gq = b(4); if (b(9) && !this.gp) togglePause(); this.gp = b(9); }
    return o;
  },
  press(k) { this.pad[k] = true; this.tap[k] = true; this.tap[k + '2'] = true; }
};
addEventListener('keydown', e => {
  const k = Input.KEYS[e.code]; if (!k) return; if (G.st === 'play') { e.preventDefault(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); } if (e.repeat) return; Snd.init();
  if (Input.touch && !document.body.classList.contains('kb')) { Input.touch = false; document.body.classList.add('kb'); layout(); }
  if (k === 'pause') { if (G.offQ) powerOff(); else togglePause(); } else if (k[0] === 'c') { if (k === 'cq') cycleWeapon(-1); else if (k === 'ce') cycleWeapon(1); else setWeapon(WK[+k[1] - 1]); } else if (k === 'ok') { if (G.offQ) powerOff(); } else { Input.key[k] = true; Input.tap[k] = true; } skipTalk();
});
addEventListener('keyup', e => { const k = Input.KEYS[e.code]; if (k) Input.key[k] = false; });
addEventListener('blur', () => { Input.key = {}; Input.pad = {}; Input.touches.clear(); });

/* ---- タッチパッド ---- */
function setupPad() {
  const pad = document.getElementById('pad'), rk = document.getElementById('rocker'), nub = document.getElementById('nub'), act = document.getElementById('act'), btns = [...act.querySelectorAll('.ab')];
  const refresh = () => {
    const p = {}, on = new Set(); let dir = 0;
    for (const t of Input.touches.values()) {
      if (t.z === 'm') { const r = rk.getBoundingClientRect(), dx = t.x - t.cx; if (Math.abs(dx) > 28) t.cx = t.x - Math.sign(dx) * 28; /* 基準が指を追うので 少しもどすだけで反転 */ dir = Math.abs(dx) < 5 ? (t.dir || 0) : Math.sign(dx); t.dir = dir; nub.style.transform = `translateX(${clamp(dx, -28, 28)}px)`; }
      else if (t.z === 'a') { // ふちからの距離で判定。押している間は今のボタンを優先し、ショットとジャンプのちょうど中間だけ両方
        const q = btns.map(b => { const r = b.getBoundingClientRect(); return { k: b.dataset.k, d: Math.hypot(t.x - (r.left + r.width / 2), t.y - (r.top + r.height / 2)) - r.width / 2 }; }).sort((a, b) => a.d - b.d);
        const o = k => q.find(b => b.k === k), h = t.k && o(t.k), b = h && h.d - q[0].d < 8 ? h : q[0]; t.k = b.d < 36 ? b.k : null; if (t.k) on.add(t.k);
        if (Math.abs(o('s').d - o('j').d) < 9 && q[0].k !== 'd' && q[0].d < 30) { on.add('s'); on.add('j'); }
      }
    }
    if (dir < 0) p.l = true; if (dir > 0) p.r = true; for (const k of on) { p[k] = true; if (!Input.pad[k]) { Input.tap[k] = true; Input.tap[k + '2'] = true; } } if (p.l) Input.tap.l = true; if (p.r) Input.tap.r = true; Input.pad = p;
    rk.classList.toggle('l', !!p.l); rk.classList.toggle('r', !!p.r); if (!dir) nub.style.transform = ''; for (const b of btns) b.classList.toggle('on', on.has(b.dataset.k));
  };
  const zone = (x, y, el) => { if (el.closest('.cb,.pw')) return null; const r = rk.getBoundingClientRect(), a = act.getBoundingClientRect(), f = r.left > a.left, mid = f ? (a.right + r.left) / 2 : (r.right + a.left) / 2; return (f ? x > mid : x < mid) ? 'm' : 'a'; }; // 境目は すき間のまん中
  const start = (id, x, y, el) => { const z = zone(x, y, el); if (!z) return false; let cx = x; if (z === 'm') { const r = rk.getBoundingClientRect(), c = r.left + r.width / 2; cx = Math.abs(x - c) < r.width * .62 ? c : x; } if (z === 'm') { const n = performance.now(), d = Math.abs(x - cx) < 5 ? 0 : Math.sign(x - cx), L = Input.lastM; if (SAVE.opt.dbl && d && L && L.d === d && n - L.t < 280) { Input.tap.d = Input.tap.d2 = true; Input.lastM = null; } else Input.lastM = { d, t: n }; }
    Input.touches.set(id, { x, y, z, cx }); return true; };
  pad.addEventListener('touchstart', e => { Snd.init(); if (!Input.touch) { Input.touch = true; document.body.classList.remove('kb'); } let u = false; for (const t of e.changedTouches) u = start(t.identifier, t.clientX, t.clientY, t.target) || u; if (u) { e.preventDefault(); refresh(); skipTalk(); } }, { passive: false });
  pad.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) { const q = Input.touches.get(t.identifier); if (q) { q.x = t.clientX; q.y = t.clientY; } } refresh(); }, { passive: false });
  const end = e => { const live = new Set([...e.touches].map(t => t.identifier)); for (const k of [...Input.touches.keys()]) if (k !== 'mouse' && !live.has(k)) Input.touches.delete(k); refresh(); };
  pad.addEventListener('touchend', end); pad.addEventListener('touchcancel', end);
  pad.addEventListener('mousedown', e => { Snd.init(); if (start('mouse', e.clientX, e.clientY, e.target)) refresh(); }); addEventListener('mousemove', e => { const q = Input.touches.get('mouse'); if (q) { q.x = e.clientX; q.y = e.clientY; refresh(); } }); addEventListener('mouseup', () => { if (Input.touches.delete('mouse')) refresh(); });
  const hit = (el, fn) => { let last = 0; const f = e => { e.preventDefault(); const n = Date.now(); if (n - last < 250) return; last = n; Snd.init(); fn(); }; el.addEventListener('touchstart', f, { passive: false }); el.addEventListener('click', f); };
  document.querySelectorAll('#colors .cb').forEach((b, i) => hit(b, () => setWeapon(WK[i]))); hit(document.getElementById('power'), () => { if (G.offQ) powerOff(); else togglePause(); });
  document.getElementById('tv').addEventListener('pointerdown', () => { Snd.init(); skipTalk(); if (G.offQ && G.bt > (Input.touch ? 300 : 20)) powerOff(); });
  document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('contextmenu', e => { if (G.st === 'play') e.preventDefault(); }); document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
}
