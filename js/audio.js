'use strict';
/* Nagar: all sound is synthesised here. Music is composed on the fly, so no two evenings are the same. */
(function () {
const G = globalThis.G, { U, S, R } = G;
const Z = G.Snd = { on: false, vol: { music: .5, world: .6 } };
let ac = null, mus, wor, ui, verb, hum, rainG, pl = {}, t0 = 0, nextPhrase = 0, nextDrone = 0, nextBird = 0, nextHorn = 0, nextBell = 0;
const rnd = Math.random;

/* A plucked string, computed once per pitch */
const pluck = (f, sec, soft) => {
  const sr = 22050, n = Math.floor(sr * sec), b = ac.createBuffer(1, n, sr), d = b.getChannelData(0), p = Math.max(2, Math.round(sr / f)), q = new Float32Array(p); let l = 0;
  for (let i = 0; i < p; i++) { l += (rnd() * 2 - 1 - l) * soft; q[i] = l; } let m = 0; for (let i = 0; i < p; i++) m += q[i] / p; for (let i = 0; i < p; i++) q[i] -= m;
  for (let i = 0; i < n; i++) { const a = i % p, k = (a + 1) % p; d[i] = q[a]; q[a] = (q[a] * .52 + q[k] * .48) * .9975; } let mx = 0; for (let i = 0; i < n; i++) mx = Math.max(mx, Math.abs(d[i])); for (let i = 0; i < n; i++) d[i] *= .8 / (mx || 1) * Math.min(1, (n - i) / (sr * .3)); return b;
};
/* Sound is a bonus: if a device refuses it, the game carries on silently */
Z.start = () => { if (Z.dead) return; try { open(); } catch (e) { Z.dead = true; ac = null; console.warn('sound off:', e.message); } };
const open = () => {
  if (ac) { if (ac.state !== 'running') ac.resume(); return; } const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return; ac = new C();
  const out = ac.createDynamicsCompressor(); out.threshold.value = -16; out.connect(ac.destination); mus = ac.createGain(); wor = ac.createGain(); ui = ac.createGain(); [mus, wor, ui].forEach(g => g.connect(out)); ui.gain.value = .5;
  const sr = ac.sampleRate, ir = ac.createBuffer(1, sr * 2, sr), d = ir.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l += ((rnd() * 2 - 1) - l) * .22 * 22050 / sr; d[i] = l * Math.pow(1 - i / d.length, 3.2); } verb = ac.createConvolver(); verb.buffer = ir; const vg = ac.createGain(); vg.gain.value = .5; verb.connect(vg); vg.connect(mus);
  /* a low city rumble, with everything above 200 Hz removed so it never hisses */
  const nb = ac.createBuffer(1, 22050 * 4, 22050), e = nb.getChannelData(0); let b = 0; for (let i = 0; i < e.length; i++) { b = (b + (rnd() * 2 - 1) * .02) / 1.02; e[i] = b * 3.2; } for (let i = 0; i < 2000; i++) e[i] = e[i] * i / 2000 + e[e.length - 2000 + i] * (1 - i / 2000);
  const loop = (f, q) => { const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; s.loopEnd = 3.9; const w = ac.createBiquadFilter(); w.type = 'lowpass'; w.frequency.value = f; w.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(w); w.connect(g); g.connect(wor); s.start(); return g; }; hum = loop(190, .3); rainG = loop(1500, .2);
  Z.on = true; Z.mix();
};
Z.mix = () => { if (!ac) return; const t = ac.currentTime; mus.gain.setTargetAtTime(Z.vol.music * .55, t, .3); wor.gain.setTargetAtTime(Z.vol.world * .8, t, .3); ui.gain.setTargetAtTime(Z.vol.world * .7, t, .1); };
Z.sleep = () => { if (ac && ac.state === 'running') ac.suspend(); }; Z.wake = () => { if (ac && ac.state !== 'running') { const p = ac.resume(); if (p && p.catch) p.catch(() => { }); } };
const note = (f, t, v, o) => { const k = Math.round(f * 4) + (o.low ? 'l' : ''); const b = pl[k] || (pl[k] = pluck(f, o.low ? 3.4 : 2.2, o.low ? .16 : .42)); const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; if (o.bend) { s.playbackRate.setValueAtTime(o.bend, t); s.playbackRate.linearRampToValueAtTime(1, t + .12); } g.gain.value = v; s.connect(g); g.connect(mus); g.connect(verb); s.start(t); };
/* Scales by the hour, over C sharp */
const SA = 138.59, RAG = [[0, 3, 5, 8, 10], [0, 2, 4, 7, 9], [0, 2, 5, 7, 9], [0, 2, 4, 6, 7, 9, 11]], hz = (sc, i) => { const n = sc.length, o = Math.floor(i / n); return SA * 2 * Math.pow(2, o + sc[((i % n) + n) % n] / 12); };
let deg = 0;
function music(t) {
  const h = S.hr(), sc = RAG[h < 5 || h > 21.5 ? 0 : h < 11 ? 1 : h < 16 ? 2 : 3];
  if (t > nextDrone) { const b = nextDrone < t - 5 ? t + .1 : nextDrone; [[.75, .10], [1, .12], [1, .11], [.5, .13]].forEach(([k, v], i) => note(SA * k, b + i * .92, v * .62, { low: 1 })); nextDrone = b + 5.4; }
  if (t > nextPhrase) { let b = Math.max(t + .1, nextPhrase); const n = 4 + Math.floor(rnd() * 5), beat = .34 + rnd() * .12; for (let i = 0; i < n; i++) { deg += [-2, -1, -1, 1, 1, 2, 0][Math.floor(rnd() * 7)]; deg = U.clamp(deg, -3, sc.length + 3); if (i === n - 1) deg = rnd() < .6 ? 0 : Math.round(sc.length * .6); note(hz(sc, deg), b, .17 + rnd() * .09, { bend: rnd() < .22 ? .944 : 0 }); if (rnd() < .18) note(hz(sc, deg + 1), b - .07, .07, {}); b += beat * [1, 1, 1, 2, .5, 1.5][Math.floor(rnd() * 6)]; } nextPhrase = b + 1.6 + rnd() * 6; }
}
/* Simple tones for effects */
const tone = (f, d, o) => { if (!ac) return; const t = ac.currentTime + (o.at || 0), s = ac.createOscillator(), g = ac.createGain(); s.type = o.type || 'sine'; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.v || .2, t + (o.a || .006)); g.gain.exponentialRampToValueAtTime(.0001, t + d); let n = s; if (o.lp) { const w = ac.createBiquadFilter(); w.type = 'lowpass'; w.frequency.value = o.lp; s.connect(w); n = w; } n.connect(g); g.connect(o.bus || ui); s.start(t); s.stop(t + d + .05); };
const thud = (d, f, v, bus) => { if (!ac) return; const t = ac.currentTime, b = ac.createBuffer(1, Math.floor(22050 * d), 22050), q = b.getChannelData(0); let l = 0; for (let i = 0; i < q.length; i++) { l += ((rnd() * 2 - 1) - l) * f; q[i] = l * Math.pow(1 - i / q.length, 2.6); } const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = v; s.connect(g); g.connect(bus || ui); s.start(t); };
Z.tap = () => tone(620, .05, { v: .07, to: 480 });
Z.place = () => { tone(190, .16, { v: .32, to: 88 }); thud(.14, .25, .5); };
Z.road = () => { thud(.2, .12, .8); tone(130, .1, { v: .16, to: 90 }); };
Z.clear = () => { thud(.32, .3, .7); tone(110, .24, { v: .24, to: 48, type: 'triangle' }); };
Z.no = () => { tone(196, .11, { v: .12, type: 'triangle' }); tone(165, .16, { v: .12, type: 'triangle', at: .1 }); };
Z.undo = () => tone(330, .12, { v: .13, to: 520 });
Z.goal = () => { if (ac) [0, 2, 4, 5, 7].forEach((d, i) => note(hz(RAG[1], d), ac.currentTime + i * .1, .3, {})); };
Z.msg = () => { tone(880, .07, { v: .05 }); tone(1174, .1, { v: .05, at: .07 }); };
Z.horn = () => { const k = U.clamp(1.3 - R.cam.d / 70, .12, 1) * .14; for (const f of [311, 370, 466]) { tone(f, 1.5, { v: k, type: 'sawtooth', lp: 900, a: .12, bus: wor }); tone(f, .7, { v: k, type: 'sawtooth', lp: 900, a: .08, at: 1.7, bus: wor }); } };
Z.siren = () => { for (let i = 0; i < 6; i++) tone(i & 1 ? 620 : 830, .36, { v: .07, type: 'triangle', at: i * .36, a: .03, bus: wor }); };
Z.pop = () => { const k = .22 + rnd() * .2; tone(90 + rnd() * 50, .5, { v: k, to: 34, bus: wor }); thud(.7, .09, k * 1.4, wor); };
Z.splash = () => { thud(.5, .35, .16, wor); tone(900, .16, { v: .03, to: 1500, bus: wor }); tone(1300, .14, { v: .025, to: 1900, at: .12, bus: wor }); };
Z.bell = () => { for (const [f, v] of [[523, .07], [1046 * 1.01, .035], [1568, .02]]) tone(f, 2.6, { v, a: .004, bus: wor }); };
Z.thunder = () => { thud(2.6, .03, 1.4, wor); };
Z.update = () => { if (!ac || !hum || ac.state !== 'running') return; try { ambience(); } catch (e) { Z.dead = true; ac = null; } };
const ambience = () => { const t = ac.currentTime; if (t - t0 < .2) return; t0 = t; const A = G.A, c = R.cam, h = S.hr(), near = U.clamp(1.25 - c.d / 60, 0, 1), cars = A.list.length; if (Z.vol.music > .01 && !Z.hush) music(t);
  hum.gain.setTargetAtTime(Math.min(.5, cars / 260) * (.25 + near * .6), t, 1); rainG.gain.setTargetAtTime(S.rain * .5, t, .8);
  if (S.rain > .7 && rnd() < .006) Z.thunder();
  if (t > nextBird && h > 5 && h < 18.5 && S.rain < .2) { nextBird = t + 1 + rnd() * (h < 8 ? 3 : 10); const f = 2100 + rnd() * 1500, n = 2 + Math.floor(rnd() * 4), v = .012 + .014 * near; for (let i = 0; i < n; i++) tone(f * (1 + rnd() * .12), .07, { v, to: f * (1.15 + rnd() * .3), at: i * .11, bus: wor }); }
  if (t > nextBird && (h >= 19 || h < 4.5) && S.temp > 20) { nextBird = t + .9 + rnd(); for (let i = 0; i < 5; i++) tone(4150, .03, { v: .007, at: i * .05, bus: wor }); }
  if (t > nextHorn && near > .35 && cars > 12) { nextHorn = t + 1.6 + rnd() * 8 / (1 + S.jam * 5); const f = [392, 440, 523, 587][Math.floor(rnd() * 4)], v = .035 * near; for (let i = 0; i < 1 + Math.floor(rnd() * 3); i++) for (const k of [1, 1.26]) tone(f * k, .13, { v, type: 'triangle', at: i * .19, lp: 1700, bus: wor }); }
  if (t > nextBell && h > 17.8 && h < 19.4 && S.done.ghat && c.d < 50) { nextBell = t + 1.2 + rnd() * 3; const sd = G.W.riverSD(c.x, c.z); if (sd < 14) Z.bell(); }
};
})();
