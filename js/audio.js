'use strict';
/* ============================================================
   audio.js  チップチューン音源・オリジナル曲・効果音
   音声ファイルは使わず WebAudio で合成する
   ============================================================ */
/* 書式: コード進行(1小節ずつ) と メロディ "音名.長さ" (16分音符単位。r は休符) */
const SONGS = {
  title: { bpm: 138, bass: 'oct', drum: 'rock', lead: .25, ch: 'F G Em Am F G C C F G Em Am Dm E Am Am', m: `
c6.3 a5.3 f5.2 a5.4 c6.4|d6.3 b5.3 g5.2 b5.4 d6.4|e6.6 d6.2 b5.4 g5.4|a5.8 r.2 e5.2 a5.2 b5.2|
c6.3 a5.3 f5.2 a5.4 c6.4|d6.3 e6.3 f6.2 g6.4 f6.4|e6.10 r.2 d6.2 c6.2|g5.8 r.4 g5.2 a5.2|
c6.3 a5.3 c6.2 f6.6 e6.2|d6.3 b5.3 d6.2 g6.6 f6.2|e6.3 d6.3 b5.2 g5.4 b5.4|c6.6 b5.2 a5.8|
f5.3 a5.3 d6.2 f6.4 d6.4|e6.3 d6.3 b5.2 g#5.4 b5.4|a5.4 e5.2 a5.2 c6.4 e6.4|a6.8 r.8` },
  select: { bpm: 118, bass: 'funk', drum: 'shuffle', lead: .5, ch: 'Dm G C Am Dm G C A', m: `
f5.2 r.1 f5.1 a5.2 r.2 d6.2 c6.2 a5.2 r.2|g5.2 r.1 g5.1 b5.2 r.2 d6.4 b5.4|e6.3 d6.3 c6.2 g5.4 e5.4|a5.6 r.2 c6.2 b5.2 a5.2 g5.2|
f5.2 r.1 f5.1 a5.2 r.2 d6.2 c6.2 a5.2 r.2|b5.2 r.1 b5.1 d6.2 r.2 g6.4 f6.4|e6.4 c6.4 g5.4 c6.4|a5.4 c#6.4 e6.4 r.4` },
  sofa: { bpm: 126, bass: 'bounce', drum: 'shuffle', lead: .5, ch: 'C Am F G C Am Dm G F G Em Am F G C C', m: `
e5.3 g5.3 c6.2 b5.2 g5.2 e5.4|a5.3 g5.3 e5.2 c5.8|f5.3 a5.3 c6.2 a5.2 f5.2 c5.4|d5.3 e5.3 f5.2 g5.8|
e5.3 g5.3 c6.2 b5.2 g5.2 e5.4|a5.3 b5.3 c6.2 e6.8|d6.3 c6.3 a5.2 f5.4 a5.4|g5.10 r.6|
a5.4 c6.4 f6.4 e6.2 d6.2|b5.4 d6.4 g6.4 f6.2 e6.2|e6.3 b5.3 g5.2 b5.8|c6.3 a5.3 e5.2 a5.8|
f5.2 g5.2 a5.2 c6.2 d6.4 c6.4|g5.2 a5.2 b5.2 d6.2 e6.4 d6.4|c6.6 g5.2 e5.4 g5.4|c6.4 r.4 c6.4 r.4` },
  ice: { bpm: 142, bass: 'oct', drum: 'rock', lead: .125, ch: 'Em C G D Em C Am B C D Em G Am Bm C B', m: `
e5.3 g5.3 b5.2 a5.3 g5.3 d5.2|e5.6 r.2 e5.2 f#5.2 g5.4|d5.3 g5.3 b5.2 d6.4 b5.4|a5.6 r.2 f#5.2 g5.2 a5.4|
b5.3 a5.3 g5.2 e5.3 g5.3 b5.2|c6.6 r.2 b5.2 a5.2 g5.4|a5.3 c6.3 e6.2 d6.4 c6.4|b5.8 a5.4 f#5.4|
g5.4 e5.2 g5.2 c6.6 b5.2|a5.4 f#5.2 a5.2 d6.6 c6.2|b5.3 g5.3 e5.2 b5.4 e6.4|d6.6 b5.2 g5.4 d5.4|
c6.3 b5.3 a5.2 e5.4 a5.4|d6.3 c6.3 b5.2 f#5.4 b5.4|e6.3 d6.3 c6.2 g5.4 c6.4|d#6.8 b5.4 r.4` },
  fire: { bpm: 160, bass: 'drive', drum: 'fast', lead: .25, ch: 'Dm Dm Bb C Dm Dm Gm A Bb C Am Dm Gm Bb A A', m: `
d5.2 d5.2 r.2 f5.2 r.2 d5.2 g5.2 f5.2|a5.4 g5.2 f5.2 d5.4 c5.4|d5.2 d5.2 r.2 f5.2 r.2 g5.2 a5.2 bb5.2|c6.6 bb5.2 a5.4 g5.4|
d5.2 d5.2 r.2 f5.2 r.2 d5.2 g5.2 f5.2|a5.4 g5.2 a5.2 d6.4 c6.4|bb5.3 a5.3 g5.2 d5.4 g5.4|a5.6 e5.2 c#5.4 e5.4|
f5.3 bb5.3 d6.2 c6.4 bb5.4|g5.3 c6.3 e6.2 d6.4 c6.4|a5.3 c6.3 e6.2 e6.4 c6.4|d6.10 r.2 a5.2 c6.2|
bb5.3 d6.3 g6.2 f6.4 d6.4|d6.3 bb5.3 f5.2 bb5.4 d6.4|c#6.4 a5.4 e5.4 a5.4|a5.2 a5.2 r.2 a5.2 c#6.4 e6.4` },
  wind: { bpm: 150, bass: 'bounce', drum: 'rock', lead: .25, ch: 'G A F#m Bm G A D D G A F#m Bm Em A D A', m: `
b5.3 a5.3 g5.2 d5.4 g5.4|a5.3 b5.3 c#6.2 e5.8|a5.3 f#5.3 c#5.2 f#5.4 a5.4|b5.10 r.2 a5.2 b5.2|
d6.3 c#6.3 b5.2 g5.4 b5.4|c#6.3 b5.3 a5.2 e5.4 a5.4|f#5.3 a5.3 d6.2 f#6.4 e6.4|d6.10 r.6|
d6.2 b5.2 g5.2 b5.2 d6.4 g6.4|e6.2 c#6.2 a5.2 c#6.2 e6.8|c#6.2 a5.2 f#5.2 a5.2 c#6.4 f#6.4|d6.2 b5.2 f#5.2 b5.2 d6.8|
e6.3 d6.3 b5.2 g5.4 b5.4|c#6.3 d6.3 e6.2 a5.4 c#6.4|d6.6 a5.2 f#5.4 a5.4|a5.4 b5.4 c#6.4 e6.4` },
  elec: { bpm: 146, bass: 'pump', drum: 'four', lead: .125, ch: 'Cm Cm Ab Bb Cm Eb Fm G Ab Bb Gm Cm Fm Ab G G', m: `
c5.1 r.1 c5.1 r.1 eb5.2 c5.2 g5.2 r.2 f5.2 eb5.2|c5.1 r.1 c5.1 r.1 eb5.2 c5.2 bb5.2 r.2 g5.4|ab5.1 r.1 ab5.1 r.1 c6.2 ab5.2 g5.2 r.2 eb5.4|f5.2 g5.2 f5.2 d5.2 bb4.4 d5.4|
c5.1 r.1 c5.1 r.1 eb5.2 c5.2 g5.2 r.2 f5.2 eb5.2|g5.3 bb5.3 eb6.2 d6.4 bb5.4|c6.3 ab5.3 f5.2 ab5.4 c6.4|b5.6 g5.2 d5.4 g5.4|
c6.6 bb5.2 ab5.4 eb5.4|d6.6 c6.2 bb5.4 f5.4|bb5.3 d6.3 g6.2 f6.4 d6.4|eb6.10 r.2 d6.2 c6.2|
ab5.3 c6.3 f6.2 eb6.4 c6.4|c6.3 eb6.3 ab6.2 g6.4 eb6.4|d6.4 b5.4 g5.4 b5.4|g5.2 g5.2 b5.2 b5.2 d6.2 d6.2 f6.2 f6.2` },
  tv: { bpm: 164, bass: 'drive', drum: 'fast', lead: .25, ch: 'Am Am F G Am C Dm E F G C Am Dm E Am E', m: `
a5.6 e5.2 a5.2 b5.2 c6.4|b5.3 a5.3 e5.2 c5.4 e5.4|f5.6 c5.2 f5.2 g5.2 a5.4|g5.3 a5.3 b5.2 d6.8|
e6.6 c6.2 a5.4 c6.4|d6.3 c6.3 g5.2 e5.4 g5.4|a5.3 d6.3 f6.2 e6.4 d6.4|e6.6 b5.2 g#5.4 b5.4|
a5.3 c6.3 f6.2 c6.4 a5.4|b5.3 d6.3 g6.2 d6.4 b5.4|e6.3 d6.3 c6.2 g5.4 c6.4|a5.2 b5.2 c6.2 e6.2 a6.8|
f6.3 e6.3 d6.2 a5.4 d6.4|e6.3 d6.3 b5.2 g#5.4 b5.4|a5.10 r.2 a5.2 b5.2|c6.4 b5.4 g#5.4 e5.4` },
  yu: { bpm: 112, bass: 'bounce', drum: 'shuffle', lead: .5, ch: 'F C Dm Am Bb F Gm C Bb C Am Dm Gm C F F', m: `
c6.3 d6.1 c6.4 a5.4 g5.4|g5.3 a5.1 g5.4 e5.4 c5.4|d5.3 f5.1 a5.4 d6.4 c6.4|a5.8 r.4 c6.2 d6.2|
f6.3 d6.1 d6.4 c6.4 a5.4|a5.3 c6.1 a5.4 f5.4 c5.4|d5.3 f5.1 g5.4 a5.4 g5.4|g5.10 r.6|
d6.4 d6.2 f6.2 g6.4 f6.4|e6.4 c6.2 e6.2 g6.8|e6.3 d6.1 c6.4 a5.4 c6.4|d6.8 a5.4 r.4|
g5.3 a5.1 bb5.4 d6.4 g6.4|f6.3 e6.1 d6.4 c6.4 e6.4|f6.6 c6.2 a5.4 c6.4|f5.8 r.8` },
  kou: { bpm: 138, bass: 'pump', drum: 'four', lead: .25, ch: 'Am Am Dm Am F G Em Am Dm G C F Dm E Am E', m: `
a5.4 a5.2 b5.2 c6.4 b5.2 a5.2|e6.6 c6.2 b5.4 a5.4|f6.4 e6.2 d6.2 c6.4 d6.4|e6.10 r.2 e6.2 f6.2|
a6.4 f6.2 e6.2 c6.4 a5.4|b5.4 c6.2 b5.2 g5.4 b5.4|b5.3 c6.3 b5.2 g5.4 e5.4|a5.10 r.2 a5.2 c6.2|
d6.3 f6.3 a6.2 f6.4 d6.4|d6.3 b5.3 g5.2 b5.4 d6.4|e6.3 g6.3 e6.2 c6.4 g5.4|a5.3 c6.3 f6.2 e6.4 c6.4|
d6.4 c6.2 b5.2 a5.4 f5.4|e5.3 g#5.3 b5.2 e6.4 d6.4|c6.2 b5.2 a5.4 e5.2 a5.2 c6.4|b5.4 g#5.2 b5.2 e6.4 r.4` },
  vhs: { bpm: 124, bass: 'funk', drum: 'four', lead: .125, ch: 'Bm G A F#m Bm G Em F# G A F#m Bm Em G F# F#', m: `
b5.3 d6.3 f#6.2 e6.4 d6.4|b5.6 a5.2 b5.8|c#6.3 e6.3 a6.2 g6.4 e6.4|f#6.10 r.2 f#5.2 a5.2|
b5.3 d6.3 f#6.2 b6.4 a6.4|g6.6 f#6.2 d6.4 b5.4|g5.3 b5.3 e6.2 d6.4 b5.4|c#6.10 r.6|
g6.4 f#6.2 d6.2 b5.4 d6.4|a6.4 g6.2 e6.2 c#6.4 e6.4|f#6.3 e6.3 c#6.2 a5.4 c#6.4|d6.8 b5.4 f#5.4|
g5.3 b5.3 e6.2 g6.4 e6.4|d6.3 b5.3 g5.2 b5.4 d6.4|c#6.4 a#5.2 c#6.2 f#6.8|e6.4 c#6.4 a#5.4 r.4` },
  boss: { bpm: 172, bass: 'drive', drum: 'fast', lead: .125, ch: 'Em Em F Em Em G F B', m: `
e5.2 e5.1 e5.1 r.2 g5.2 e5.2 r.2 bb5.2 a5.2|g5.2 e5.2 r.2 d5.2 e5.8|f5.2 f5.1 f5.1 r.2 a5.2 c6.2 r.2 a5.2 f5.2|e5.2 g5.2 b5.2 g5.2 e5.8|
e5.2 e5.1 e5.1 r.2 g5.2 e5.2 r.2 bb5.2 a5.2|b5.3 d6.3 g6.2 f#6.4 d6.4|c6.3 a5.3 f5.2 a5.4 c6.4|b5.4 d#6.4 f#6.4 b5.4` },
  last: { bpm: 180, bass: 'drive', drum: 'fast', lead: .25, ch: 'Cm Cm Db Cm Fm Ab G G', m: `
c6.3 g5.3 eb5.2 c5.4 eb5.4|g5.3 f5.3 eb5.2 g5.4 c6.4|db6.6 c6.2 ab5.4 f5.4|g5.8 r.2 g5.2 c6.2 d6.2|
eb6.3 d6.3 c6.2 ab5.4 c6.4|eb6.3 f6.3 g6.2 ab6.4 g6.4|g6.4 f6.4 d6.4 b5.4|g5.2 b5.2 d6.2 f6.2 g6.4 r.4` },
  ending: { bpm: 96, bass: 'soft', drum: '', lead: .5, ch: 'F G Em Am F G C C', m: `
c6.4 a5.4 f5.4 a5.2 c6.2|d6.4 b5.4 g5.4 b5.2 d6.2|e6.8 d6.4 b5.4|a5.8 e5.4 a5.4|
c6.4 a5.4 f5.4 a5.2 c6.2|d6.4 e6.4 f6.4 g6.4|e6.12 d6.2 c6.2|c6.12 r.4` },
  win: { once: 1, bpm: 160, bass: 'oct', drum: 'rock', lead: .25, ch: 'F G C C', m: `
c6.2 c6.2 a5.2 c6.2 f6.4 a6.4|g6.2 g6.2 f6.2 d6.2 g6.4 b6.4|c7.8 g6.4 e6.4|c7.4 r.12` }
};
const SEMI = { c: 0, 'c#': 1, db: 1, d: 2, 'd#': 3, eb: 3, e: 4, f: 5, 'f#': 6, gb: 6, g: 7, 'g#': 8, ab: 8, a: 9, 'a#': 10, bb: 10, b: 11 };
const midi = s => { const m = /^([a-g][#b]?)(\d)$/.exec(s); return SEMI[m[1]] + (+m[2] + 1) * 12; };
const hz = n => 440 * Math.pow(2, (n - 69) / 12);
function parseSong(s) {
  if (s.ev) return s;
  const bars = s.m.trim().split('|').map(b => b.trim()).filter(Boolean), chs = s.ch.split(' ');
  s.steps = bars.length * 16; s.ev = [];
  bars.forEach((b, i) => { let t = i * 16; for (const k of b.split(/\s+/)) { const [n, l] = k.split('.'); if (n !== 'r') (s.ev[t] = s.ev[t] || []).push([midi(n), +l]); t += +l; } if (t !== (i + 1) * 16) console.warn('bar length', s.bpm, i, t - i * 16); });
  s.cd = chs.map(c => { const m = /^([A-G][#b]?)(m?)$/.exec(c), r = SEMI[m[1].toLowerCase()]; return { r, t: [r, r + (m[2] ? 3 : 4), r + 7] }; });
  return s;
}
const BASS = {
  oct: [0, , 0, , 12, , 0, , 0, , 0, , 12, , 7,], drive: [0, , 0, , 0, , 12, , 0, , 0, , 7, , 12,], funk: [0, , , 0, , , 12, , , 0, , 7, , , 10,],
  bounce: [0, , , , 7, , , , 0, , , , 7, , 12,], pump: [, , 0, 0, , , 12, 0, , , 0, 0, , , 7, 12], soft: [0, , , , , , , , 7, , , , , , , ,]
};
const DRUM = { // k=キック s=スネア h=ハット
  rock: ['k.....k.k.......', '....s.......s...', 'h.h.h.h.h.h.h.hh'], fast: ['k..k..k.k..k..k.', '....s.......s..s', 'h.hhh.hhh.hhh.hh'],
  shuffle: ['k.......k..k....', '....s.......s...', 'h..hh..hh..hh..h'], four: ['k...k...k...k...', '....s.......s...', '..h...h...h...hh']
};
const Snd = {
  ac: null, vb: .7, vs: .8, cur: null, name: '', step: 0, next: 0, off: false, bo: 0, boost(n) { this.bo = n; },
  init() {
    if (this.ac) { if (this.ac.state !== 'running') this.ac.resume().catch(() => { }); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      const ac = this.ac = new AC(), comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(ac.destination);
      this.mb = ac.createGain(); this.ms = ac.createGain(); this.mb.connect(comp); this.ms.connect(comp);
      const dl = this.dl = ac.createDelay(1), fb = ac.createGain(), wt = ac.createGain(); dl.delayTime.value = .19; fb.gain.value = .3; wt.gain.value = .28; dl.connect(fb); fb.connect(dl); dl.connect(wt); wt.connect(this.mb);
      this.pw = {}; for (const d of [.125, .25, .5]) { const n = 28, re = new Float32Array(n), im = new Float32Array(n); for (let i = 1; i < n; i++) re[i] = 2 / (i * Math.PI) * Math.sin(i * Math.PI * d); this.pw[d] = ac.createPeriodicWave(re, im); }
      const nb = this.nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.vol(); setInterval(() => this.tick(), 30); if (this.want) { const w = this.want; this.want = null; this.name = ''; this.play(w[0], w[1]); }
      if (ac.state !== 'running') ac.resume().catch(() => { });
    } catch (e) { this.ac = null; }
  },
  hush(on) { if (this.ac) this.mb.gain.setTargetAtTime(this.vb * this.vb * .95 * (on ? .22 : 1), this.ac.currentTime, .05); }, // 一時停止の間は 音楽が遠くなる
  vol() { if (!this.ac) return; this.mb.gain.value = this.vb * this.vb * .95; this.ms.gain.value = this.vs * this.vs * 2.1; },
  play(n, done) { if (!this.ac) { this.want = [n, done]; return; } if (n === this.name && !done) return; this.name = n; this.cur = n ? parseSong(SONGS[n]) : null; this.step = 0; this.next = this.ac.currentTime + .06; this.done = done; },
  stop() { this.name = ''; this.cur = null; this.want = null; },
  pause(p) { this.off = p; if (!this.ac) return; if (p) this.ac.suspend().catch(() => { }); else this.ac.resume().catch(() => { }); },
  tone(o, f, t, d, v, type, to, out) {
    const ac = this.ac, os = ac.createOscillator(), g = ac.createGain(); if (typeof type === 'number') os.setPeriodicWave(this.pw[type]); else os.type = type;
    os.frequency.setValueAtTime(f, t); if (to) os.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + .004); if (o.sus) g.gain.setValueAtTime(v * .7, t + d * .6); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
    if (o.vib && d > .25) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 6; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * .009, t + .25); l.connect(lg); lg.connect(os.frequency); l.start(t); l.stop(t + d); }
    os.connect(g); g.connect(out); if (o.dl) g.connect(this.dl); os.start(t); os.stop(t + d + .02);
  },
  noise(t, d, v, f, q, out, type = 'bandpass', to) {
    const ac = this.ac, s = ac.createBufferSource(), g = ac.createGain(), b = ac.createBiquadFilter(); s.buffer = this.nb; b.type = type; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); b.Q.value = q;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random() * .5); s.stop(t + d + .02);
  },
  tick() {
    const ac = this.ac; if (!ac || this.off || !this.cur) return; const s = this.cur, bo = this.bo && !s.once, st = 60 / (s.bpm * (bo ? 1.13 : 1)) / 4, up = bo ? 2 : 0; // ゴールデンタイムは 速く、2半音高く
    if (this.next < ac.currentTime - .3) this.next = ac.currentTime + .05;
    while (this.next < ac.currentTime + .14) {
      const i = this.step % s.steps, t = this.next, bar = Math.floor(i / 16) % s.cd.length, q = i % 16, c = s.cd[bar], o = this.mb;
      for (const [n, l] of s.ev[i] || []) {
        this.tone({ sus: 1, vib: 1, dl: 1 }, hz(n + up), t, st * l * .92, .17, s.lead, 0, o);
        let h = null; for (let k = n - 3; k > n - 11; k--) if (c.t.some(x => (k - x) % 12 === 0)) { h = k; break; } if (h && l > 1) this.tone({ sus: 1 }, hz(h + up), t, st * l * .85, .07, .5, 0, o);
      }
      const b = BASS[s.bass][q]; if (b !== undefined) { const root = 36 + up + (c.r > 7 ? c.r - 12 : c.r); this.tone({ sus: 1 }, hz(root + b), t, st * (s.bass === 'soft' ? 7 : 1.7), .34, 'triangle', 0, o); this.tone({}, hz(root + b), t, st * 1.4, .045, .25, 0, o); }
      if (s.drum || q % 2 === 0) this.tone({}, hz(60 + up + c.t[[0, 1, 2, 1][q % 4]] + (q % 8 > 3 ? 12 : 0)), t, st * 1.1, s.drum ? .03 + .035 * (bo ? 1 : (G.rt || 0) / 100) : .06, s.drum ? .125 : 'triangle', 0, o);
      if (s.drum) { const d = DRUM[s.drum]; if (d[0][q] === 'k') { this.tone({}, 160, t, .13, .5, 'sine', 40, o); } if (d[1][q] === 's') { this.noise(t, .14, .24, 1900, .6, o); this.tone({}, 220, t, .07, .16, 'triangle', 120, o); } if (d[2][q] === 'h') this.noise(t, .035, .09, 8500, .8, o, 'highpass'); }
      if (bo && q % 2 === 0) this.tone({ dl: 1 }, hz(84 + up + c.t[[0, 2, 1, 2, 0, 1, 2, 1][q >> 1]]), t, st * 1.6, .05, .5, 0, o);
      this.next += st; this.step++;
      if (s.once && this.step >= s.steps) { this.cur = null; this.name = ''; const d = this.done; if (d) setTimeout(d, 200); return; }
    }
  },
  last: {},
  sfx(n) {
    const ac = this.ac; if (!ac || this.off || ac.state !== 'running') return; const t = ac.currentTime, o = this.ms; if (this.last[n] && t - this.last[n] < .04) return; this.last[n] = t;
    const T = (f, d, v, ty, to, dt = 0) => this.tone({}, f, t + dt, d, v, ty, to, o), N = (d, v, f, q, ty, to, dt = 0) => this.noise(t + dt, d, v, f, q, o, ty, to);
    switch (n) {
      case 'quack': T(620, .09, .13, .25, 420); T(560, .1, .13, .25, 380, .1); break;
      case 'swim': T(260, .12, .12, 'sine', 520); N(.1, .05, 900, .8); break;
      case 'splash': N(.22, .13, 1500, .6, 'bandpass', 500); break;
      case 'flip': T(740, .05, .1, .5); T(1110, .07, .09, .5, 0, .04); break;
      case 'call': T(587, .1, .16, .25); T(880, .16, .16, .25, 0, .09); break;
      case 'shot': T(1500, .08, .16, .25, 500); break;
      case 'shot1': T(900, .16, .2, .25, 260); T(1800, .1, .1, .125, 700); break;
      case 'shot2': T(500, .32, .26, .25, 90); T(1500, .25, .14, .125, 220); N(.22, .22, 1600, .7, 'bandpass', 300); break;
      case 'full': T(1320, .06, .06, .5); T(1980, .12, .07, .5, 0, .05); break;
      case 'jump': T(260, .13, .13, .5, 560); break;
      case 'wall': T(330, .12, .15, .25, 700); N(.06, .1, 2500, 1); break;
      case 'dash': N(.18, .2, 900, .8, 'bandpass', 3800); break;
      case 'land': N(.05, .1, 500, 1); break;
      case 'hit': T(700, .06, .14, .5, 300); N(.05, .12, 3000, 1); break;
      case 'ting': T(2600, .07, .1, .25, 2200); break;
      case 'boom': N(.34, .4, 900, .5, 'lowpass', 80); T(170, .26, .3, 'triangle', 40); break;
      case 'big': N(.9, .5, 1600, .4, 'lowpass', 60); T(120, .7, .4, 'triangle', 28); break;
      case 'hurt': T(440, .22, .24, .25, 110); T(300, .25, .16, .5, 80, .03); break;
      case 'die': [660, 520, 390, 260, 130].forEach((f, i) => T(f, .16, .2, .25, f * .7, i * .09)); break;
      case 'coin': T(1320, .06, .1, .5); T(1760, .12, .1, .5, 0, .05); break;
      case 'gem': [1175, 1480, 1760, 2350].forEach((f, i) => T(f, .1, .12, .5, 0, i * .05)); break;
      case 'heal': [523, 659, 784, 1047].forEach((f, i) => T(f, .09, .13, .5, 0, i * .055)); break;
      case 'check': [659, 880, 1319].forEach((f, i) => T(f, .16, .15, .25, 0, i * .08)); break;
      case 'tape': [784, 988, 1175, 1568, 1976].forEach((f, i) => T(f, .16, .15, .25, 0, i * .07)); break;
      case 'chin': T(2093, 1.1, .3, 'sine'); T(4186, .7, .12, 'sine'); T(6280, .3, .05, 'sine'); break;
      case 'warn2': T(1400, .07, .1, .25); T(1400, .07, .1, .25, 0, .1); break;
      case 'tick': T(1000, .05, .14, .5); break;
      case 'warn': for (let i = 0; i < 4; i++) { T(520, .16, .2, .25, 0, i * .36); T(390, .16, .2, .25, 0, i * .36 + .18); } break;
      case 'door': N(.4, .25, 300, 1, 'lowpass', 900); T(90, .3, .25, 'triangle', 60); break;
      case 'ice': T(2400, .16, .12, 'sine', 3600); N(.14, .13, 6000, 2); break;
      case 'freeze': [2093, 2637, 3136].forEach((f, i) => T(f, .14, .1, 'sine', 0, i * .03)); break;
      case 'break': N(.2, .28, 3800, .8, 'bandpass', 900); T(1200, .1, .1, .25, 300); break;
      case 'fire': N(.3, .3, 700, .6, 'bandpass', 1800); break;
      case 'wind': N(.45, .28, 500, 1.4, 'bandpass', 2400); break;
      case 'zap': for (let i = 0; i < 5; i++) T(300 + Math.random() * 1500, .05, .16, .125, 120, i * .035); N(.2, .16, 5000, .7); break;
      case 'spring': T(200, .22, .22, .5, 900); break;
      case 'stomp': T(110, .25, .5, 'triangle', 35); N(.2, .3, 260, .7, 'lowpass'); break;
      case 'throw': T(600, .12, .14, .25, 300); break;
      case 'blink': T(880, .05, .05, .5); break;
      case 'ui': T(880, .05, .12, .5); T(1320, .08, .12, .5, 0, .04); break;
      case 'back': T(660, .06, .12, .5); T(440, .08, .12, .5, 0, .05); break;
      case 'no': T(180, .12, .18, .25); T(160, .14, .18, .25, 0, .1); break;
      case 'buy': [880, 1109, 1319, 1760].forEach((f, i) => T(f, .12, .14, .5, 0, i * .06)); break;
      case 'get': [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => T(f, .28, .15, .25, 0, i * .09)); break;
      case 'off': T(1400, .5, .3, 'sine', 40); N(.12, .3, 4000, .6); T(60, .3, .4, 'triangle', 30, .1); break;
      case 'on': T(50, .3, .3, 'triangle', 1600); N(.25, .1, 7000, .5, 'highpass', 0, .15); break;
      case 'just': T(1760, .07, .2, .5, 2637); T(2637, .34, .16, 'sine', 1318, .05); N(.22, .16, 5200, .8, 'bandpass', 900); break;
      case 'fan': [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) => { T(f, .2, .2, .25, 0, i * .07); T(f / 2, .2, .12, .5, 0, i * .07); }); N(.5, .14, 7000, .5, 'highpass', 0, .5); break;
      case 'rew': for (let i = 0; i < 6; i++) T(500 + i * 260, .05, .11, .25, 900 + i * 300, i * .055); N(.36, .12, 3600, 1.2, 'bandpass', 900); break;
      case 'roar': T(90, .7, .4, 'triangle', 50); T(180, .6, .2, .125, 70); N(.7, .35, 500, .5, 'lowpass', 120); break;
      case 'rumble': N(.4, .3, 160, .7, 'lowpass', 90); break;
      case 'thunder': N(.9, .4, 420, .5, 'lowpass', 60); N(.12, .2, 5200, .6); break;
      case 'beat': T(150, .1, .3, 'sine', 60); N(.05, .12, 2400, 1); break;
      case 'chan': N(.12, .22, 3500, .5); T(700, .05, .14, .5, 0, .1); break;
    }
  }
};
document.addEventListener('visibilitychange', () => Snd.pause(document.hidden));
