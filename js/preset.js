'use strict';
/* Nagar: lays out a full-grown Kanpur for the title screen and the "Purana Kanpur" scenario. */
(function () {
const G = globalThis.G, { U, D, W, S } = G, N = D.N;
const MAIN = [
  [[24, 36], [56, 36], [70, 50]], [[38, 50], [74, 50], [82, 58], [82, 66]], [[64, 50], [64, 54], [76, 66]], [[66, 66], [66, 114]], [[44, 92], [96, 92]],
  [[44, 56], [44, 98]], [[0, 64], [44, 64]], [[92, 66], [92, 20]], [[82, 58], [97, 58]], [[84, 92], [84, 80]], [[110, 72], [110, 84]]];
const SEC = [
  [[56, 36], [56, 66]], [[48, 36], [48, 43]], [[70, 50], [70, 60]], [[52, 58], [64, 58]], [[78, 54], [78, 66]], [[80, 22], [106, 22]], [[36, 74], [36, 92]], [[26, 74], [44, 74]], [[66, 80], [96, 80]], [[44, 86], [66, 86]], [[54, 86], [54, 108]],
  [[76, 80], [76, 106]], [[66, 104], [90, 104]], [[90, 92], [90, 106]], [[110, 84], [126, 84]], [[118, 80], [118, 88]], [[30, 36], [30, 42]], [[96, 80], [96, 92]], [[44, 104], [66, 104]], [[36, 50], [28, 50], [28, 64]], [[100, 66], [100, 76]]];
const HUB = [[66, 50, 25], [75, 60, 20], [52, 42, 17], [70, 90, 24], [48, 94, 17], [36, 58, 13], [90, 86, 14], [92, 23, 9], [34, 74, 11], [118, 82, 10]];
const dens = (x, z) => { let m = 0; for (const h of HUB) m = Math.max(m, 1 - Math.hypot(x - h[0], z - h[1]) / h[2]); return m; };
const KIND = { 'Bada Chauraha': 'C', 'Birhana Road': 'C', 'Nayaganj': 'C', 'Parade': 'C', 'Kanpur Central': 'C', 'Fazalganj': 'I', 'Panki': 'I', 'Jajmau': 'I', 'Armapur': 'I' };

G.preset = (opt) => {
  const o = opt || {}, r = U.rng(o.seed || 77);
  W.makeMap(D.KANPUR); S.reset({ mode: 'old', name: 'Kanpur', seed: 9 });
  const lay = (L, c) => { for (let i = 0; i + 1 < L.length; i++) { const p = W.planRoad(W.line(L[i][0], L[i][1], L[i + 1][0], L[i + 1][1]), c); if (!p.err) W.buildRoad(p, c); } };
  W.hold = true;                      // work out the network once, at the end
  for (const L of MAIN) lay(L, 3); for (const L of SEC) lay(L, 2);
  /* the river road bends with the Ganga from Tilak Nagar to the bridge */
  const bend = (raw, c) => { const p = W.planRoad(W.shape(raw, 'free'), c); if (!p.err) W.buildRoad(p, c); return p.err; }, shore = [[46.5, 36.5], [46.5, 34], [47, 31.5]];
  for (let x = 48.5; x < 91; x += .5) { let z = 62; while (z > 12 && W.riverSD(x, z) > 4.6) z -= .1; shore.push([x, z]); } shore.push([92.5, Math.round(shore[shore.length - 1][1]) + .5]); G.presetErr = [bend(shore, 2)];
  /* and one flyover over Bada Chauraha */
  { const p = W.planFly(W.shape([[56.5, 50.5], [73.5, 50.5]], 'line', 1), 1, { cls: 3 }); G.presetErr.push(p.err); if (!p.err) W.buildFly(p); }
  /* each locality gets its own small grid of streets and galis */
  const free = t => !W.kind[t] && !W.rail[t] && !W.bid[t];
  for (let l = 0; l < W.locN.length; l++) {
    const h = U.hash(l * 31 + 5), sx = 5 + h % 3, sz = 4 + (h >> 4) % 3, ax = (h >> 8) % sx, az = (h >> 12) % sz;
    const run = (P, c) => { if (P.length < 4) return; let side = 0; for (const t of P) for (const d of (P[1] - P[0] === 1 ? [0, 2] : [1, 3])) { const q = W.nbr(t, d); if (q >= 0 && W.road[q] && !P.includes(q)) side++; } if (side > P.length * .7) return; const p = W.planRoad(P, c); if (!p.err) W.buildRoad(p, c); };
    for (let k = 0; k < N; k++) {
      if (k % sz === az) { let P = []; for (let x = 1; x < N; x++) { const t = k * N + x; if (x < N - 1 && W.loc[t] === l && free(t) && dens(x, k) > .16) P.push(t); else { run(P, (k / sz | 0) & 1 ? 2 : 1); P = []; } } }
      if (k % sx === ax) { let P = []; for (let z = 1; z < N; z++) { const t = z * N + k; if (z < N - 1 && W.loc[t] === l && free(t) && dens(k, z) > .16) P.push(t); else { run(P, (k / sx | 0) & 1 ? 1 : 2); P = []; } } }
    }
  }
  W.hold = false; W.rev.road++; W.reaccess(); for (const t of W.covL) W.tree[t] = 0;
  /* drop streets that do not reach the highway */
  S.refresh(); const main = S.comp[36 * N + 2]; for (let t = 0; t < N * N; t++) if (W.road[t] && S.comp[t] !== main) W.removeAt(t);
  const put = (k, x, z, rad = 9) => { const id = D.T[k]; for (let q = 0; q <= rad; q++) for (let a = 0; a < 16; a++) { const i = Math.round(x + Math.cos(a / 16 * 6.283) * q), j = Math.round(z + Math.sin(a / 16 * 6.283) * q); if (i < 1 || j < 1 || i > N - 2 || j > N - 2) continue; const f = W.fit(id, i, j); if (f.ok) return W.build(id, f); } return -1; };
  for (const [k, x, z] of [['stadium', 62, 33], ['ghanta', 76, 64], ['mill', 60, 61], ['gol', 68, 46], ['mandir', 40, 53], ['mandir', 79, 57], ['mandir', 70, 98], ['masjid', 60, 53], ['masjid', 73, 57], ['masjid', 114, 83], ['gurudwara', 54, 45], ['church', 60, 39], ['garden', 77, 47], ['garden', 47, 50], ['maidan', 86, 55], ['maidan', 58, 95], ['park', 53, 39], ['park', 71, 84], ['park', 48, 96], ['park', 82, 97], ['chaat', 67, 53], ['chaat', 71, 80],
    ['hosp', 52, 53], ['clinic', 72, 88], ['clinic', 40, 88], ['school', 54, 41], ['school', 73, 95], ['school', 46, 95], ['college', 58, 44], ['thana', 74, 52], ['chowki', 64, 90], ['fire', 80, 62], ['tanki', 58, 50], ['tanki', 72, 86], ['tanki', 48, 40], ['tanki', 50, 90], ['tanki', 88, 84], ['wworks', 74, 41], ['sub', 34, 62], ['sub', 36, 66], ['sub', 86, 78], ['sub', 50, 88], ['solar', 28, 58], ['thermal', 12, 67], ['safai', 62, 78], ['safai', 48, 60], ['depot', 82, 78], ['etp', 38, 78],
    ['tanki', 40, 92], ['tanki', 34, 57], ['tanki', 72, 60], ['tanki', 62, 104], ['tanki', 38, 100], ['tanki', 94, 26], ['safai', 74, 90], ['safai', 42, 86], ['chowki', 90, 84], ['fire', 58, 88], ['school', 92, 88]]) put(k, x, z);
  for (const [x, z] of [[62, 50], [72, 50], [82, 60], [66, 74], [66, 84], [66, 96], [78, 92], [54, 92], [56, 44], [44, 62], [92, 60]]) { const t = z * N + x; if (W.road[t] > 1) W.stop[t] = 1; }
  for (let t = 0; t < N * N; t++) { const x = t % N, z = t / N | 0; if (W.kind[t] === 2 && x > 62 && x < 78 && z > 28) { const sw = z > (x - 54) * .52 + 22; if (sw) W.wall[t] = 2; } if (W.road[t] > 1 && W.deg(W.rm[t]) > 3 && dens(x, z) > .7) W.junc[t] = r() < .4 ? 1 : 0; }
  W.junc[50 * N + 64] = 2;
  /* zones, then buildings that suit the street and the distance from the centre */
  const T = []; for (let t = 0; t < N * N; t++) if (W.canZone(t)) { const n = W.roadNear(t, 2); if (n >= 0) T.push([t, n]); }
  for (const [t, n] of T) {
    const x = t % N, z = t / N | 0, d = dens(x, z); if (d < .1 && r() < .7) continue; const k = KIND[W.locN[W.loc[t]]], c = W.road[n], front = W.roadNear(t, 1) >= 0; let zn = 1;
    if (k === 'I') zn = r() < .86 ? 3 : 1; else if (k === 'C') zn = c > 1 && front ? (r() < .8 ? 2 : 1) : r() < .3 ? 2 : 1; else zn = c === 3 && front ? (r() < .55 ? 2 : 1) : c === 2 && front ? (r() < .1 ? 2 : 1) : 1;
    W.zone[t] = zn; W.tree[t] = 0;
  }
  for (let i = T.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [T[i], T[j]] = [T[j], T[i]]; }
  const mk = (t, zn, w, l) => { const x = t % N, z = t / N | 0, b = W.addB(zn, x, z, w, w, 2, l, Math.floor(r() * 65536), 1); if (b < 0) return; if (zn === 1) W.bo[b] = Math.round(W.bc[b] * (.82 + r() * .18)); W.bm[b] = 50 + r() * 14; S.gen[b]++; };
  for (const big of [1, 0]) for (const [t, n] of T) {
    const zn = W.zone[t]; if (!zn || W.bid[t]) continue; const x = t % N, z = t / N | 0, d = dens(x, z), c = W.road[n];
    if (big) { if (c < 2 || r() > (c === 3 ? .5 : .16) * (d + .1) || x > N - 3 || z > N - 3) continue; let ok = 1; for (let q = 0; q < 4; q++) { const k = (z + (q >> 1)) * N + x + (q & 1); if (W.bid[k] || W.zone[k] !== zn || !W.canZone(k)) ok = 0; } if (ok) mk(t, zn, 2, c === 3 && r() < d * .85 - .12 ? 4 : 3); }
    else { if (r() < .05 + (d < .3 ? .22 : 0)) continue; mk(t, zn, 1, r() < .2 + d * .75 ? 2 : 1); }
  }
  for (let t = 0; t < N * N; t++) { const x = t % N, z = t / N | 0; if (dens(x, z) > .22 && !W.kind[t] && !W.bid[t] && !W.road[t] && !W.rail[t] && !W.zone[t] && !W.cov[t] && W.lev[t] !== 1) W.tree[t] = r() < .55 ? 1 + Math.floor(r() * 2.4) : 0; }
  W.rev.road++; W.rev.zone++; W.rev.b++; W.reaccess(); W.dirty.fill(1); W.stack = [];
  Object.assign(S, { money: 3500000, river: 21, gi: 15, passes: 5, t: 8 }); S.done.junc = 1; S.done.ghat = 6;
  S.settle(o.quick ? 1 : 3); S.river = 21; for (let b = 0; b < W.nb; b++) if (W.bt[b] === 1) W.bm[b] = S.feel(b); S.settle(1); S.notes = []; S.best = S.pop;
  return S.pop;
};
})();
