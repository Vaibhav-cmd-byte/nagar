'use strict';
/* Nagar: the living part. Time, weather, people, work, roads, money, the river. */
(function () {
const G = globalThis.G, { U, D, W } = G, N = D.N, T = N * N, TM = T - 1, T2 = T * 2, MB = W.MB, B = D.B, ID = D.T;
const S = G.S = {};
const f32 = () => new Float32Array(T);
/* vc, load, tc, comp and the service maps cover both road levels: node t is the ground, t + T the flyover or tunnel there */
S.vc = new Float32Array(T2); S.load = new Float32Array(T2); S.air = f32(); S.val = f32(); S.fl = new Uint8Array(T); S.tc = new Uint8Array(T2).fill(8);
S.svD = D.SVC.map(() => new Uint16Array(T2).fill(65535)); S.svS = D.SVC.map(() => new Uint16Array(T2));
S.busD = new Uint8Array(T).fill(255); S.metD = new Uint8Array(T).fill(255); S.metS = new Uint8Array(T); S.comp = new Uint16Array(T2); S.scc = S.comp; S.main = 0;
S.reach = new Float32Array(MB); S.cmt = new Float32Array(MB); S.od = []; S.hod = [];
S.gen = new Uint16Array(MB);
let rnd = U.rng(5), tickN = 0, cur = 0, sms = -1, grade = -1;

S.reset = opt => {
  const o = opt || {};
  Object.assign(S, {
    mode: o.mode || 'fresh', name: o.name || 'Kanpur', t: 8, speed: 1, money: o.mode === 'free' ? 1e9 : 4000000, loan: 0, loans: [], credit: { miss: [], cut: [], done: 0 }, free: o.mode === 'free', tax: { R: 9, C: 9, I: 9 },
    pop: 0, workers: 0, employed: 0, jobs: 0, filled: 0, jobsC: 0, jobsI: 0, homeCap: 0, dem: [1, .6, .7], mood: 60, river: 62, riverT: 62, level: -.25, sev: .3, rain: 0, rainT: 0, rainLeft: 0, fog: 0, temp: 28, fest: null,
    cover: { water: 0, health: 0, school: 0, safety: 0, fire: 0, safai: 0 }, pw: { sup: 0, dem: 0, cut: 0 }, tour: 0, jam: 0, jamAt: -1, busR: 0, metR: 0, metroStn: 0, busCap: 0, aqi: 0,
    done: { road: 0, zR: 0, zC: 0, zI: 0, follow: 0, junc: 0, ghat: 0, rob: 0, dolphin: 0 }, gi: 0, mods: [], hist: [], feed: [], notes: [], ev: null, evLast: -30, evSeen: {}, rank: 0, lastNet: 0, book: {}, lost: null, whistle: 0, cows: 0, unread: 0, left: 0, passes: 0, sew: null, eff: null, jamV: 0, anyStop: false, wetHomes: 0, best: 0, log: [], prob: {}, probB: {}, acc: 0, floodRev: 1, viewRev: 1, seed: o.seed || 1, won: 0,
    rules: new Array(48).fill(0), fund: { water: 1, health: 1, school: 1, safety: 1, fire: 1, safai: 1, transit: 1 }, ride: 0
  });
  S.locP = new Float32Array(48);
  for (const a of [S.vc, S.load, S.air, S.val, S.fl, S.comp]) a.fill(0);
  S.tc.fill(8); S.svD.forEach(a => a.fill(65535)); S.svS.forEach(a => a.fill(0)); S.busD.fill(255); S.metD.fill(255);
  S.reach.fill(0); S.cmt.fill(0); S.od = []; S.hod = []; S.gen.fill(0);
  cp = null; tickN = 0; cur = 0; rnd = U.rng(S.seed * 31 + 7); revs.cand = revs.comp = revs.met = -1; probAcc = {}; probEx = {}; sms = grade = -1;
};
S.monAbs = () => 9 + Math.floor(S.t / 24);
S.mon = () => S.monAbs() % 12;
S.year = () => 2026 + Math.floor(S.monAbs() / 12);
S.hr = () => S.t % 24;
S.count = k => { let n = 0; const id = ID[k]; for (let b = 0; b < W.nb; b++) if (W.bt[b] === id && W.bs[b] === 1) n++; return n; };
S.open = d => S.free || S.best >= (d.at || 0);
S.note = (k, t, x, o) => { S.notes.push(Object.assign({ k, t, x }, o)); };

/* Effects of decisions: mod(kind, amount, months, label) adds one, m(kind) reads the total */
S.mod = (k, v, m, l) => { S.mods.push({ k, v, u: S.t + m * 24, l }); };
S.m = k => { let s = 0; for (const m of S.mods) if (m.k === k) s += m.v; return s; };
/* Mohalla rules: one bit per rule for every locality */
const RB = {}; D.RULES.forEach((r, i) => { RB[r.k] = i; });
S.rule = (t, k) => (S.rules[W.loc[t]] >> RB[k] & 1) === 1;
S.ruleL = (l, k) => (S.rules[l] >> RB[k] & 1) === 1;
S.setRule = (l, k, on) => { if (on) S.rules[l] |= 1 << RB[k]; else S.rules[l] &= ~(1 << RB[k]); if (on) S.done.rule = (S.done.rule || 0) + 1; costs(); };
S.ruleCost = (l, k) => Math.round((D.RULES[RB[k]].c || 0) * (S.locP[l] || 0));
const plotB = b => W.bz[b] * N + W.bx[b];
const fundK = f => f === undefined ? 1 : f < 1 ? f : 1 + (f - 1) * .7;
S.pay = (c) => { if (!S.free) S.money -= c; };
S.can = c => S.free || S.money >= c || c <= 0;

/* ---------- Spreading along roads ---------- */
const dist = new Uint16Array(T2), prev = new Int16Array(T2), srcI = new Uint16Array(T2), order = new Uint16Array(T2);
let nOrd = 0;
const bh = new Int32Array(256), EN = T2 * 3, en = new Uint16Array(EN), ex = new Int32Array(EN);
const qT = new Int32Array(4096), qI = new Int32Array(4096), qK = new Float32Array(4096); let nq = 0;
S.dist = dist; S.prev = prev;
/* Cheapest time from the queued nodes to everywhere, up to maxC. scaled: per-source cost factor. back: follow the roads backwards, so the answer is the time TO the queued nodes. */
let upWas = true;
function flood(maxC, scaled, stopAt, back, cost) {
  W.net(); if (W.anyUp || upWas) dist.fill(65535); else dist.fill(65535, 0, T); upWas = W.anyUp; bh.fill(-1); nOrd = 0; let ne = 0;
  for (let i = 0; i < nq; i++) { const t = qT[i]; if (t < 0 || dist[t] === 0) continue; dist[t] = 0; prev[t] = -1; srcI[t] = i; en[ne] = t; ex[ne] = bh[0]; bh[0] = ne++; }
  const O = back ? W.BO : W.FO, L = back ? W.BL : W.FL, tc = cost || S.tc;
  for (let c = 0, idle = 0; c <= maxC && idle < 256; c++) {
    let e = bh[c & 255]; if (e < 0) { idle++; continue; } idle = 0; bh[c & 255] = -1;
    while (e >= 0) {
      const t = en[e]; e = ex[e]; if (dist[t] !== c) continue;
      order[nOrd++] = t; if (t === stopAt) return c;
      const s = srcI[t];
      for (let i = O[t], z = O[t + 1]; i < z; i++) {
        const n = L[i]; let k = tc[n]; if (scaled) k = Math.max(1, Math.round(k * qK[s]));
        const v = c + k; if (v < dist[n] && ne < EN) { dist[n] = v; prev[n] = t; srcI[n] = s; en[ne] = n; const q = v & 255; ex[ne] = bh[q]; bh[q] = ne++; }
      }
    }
  }
  return -1;
}
const q0 = () => { nq = 0; }, qAdd = (t, i, k) => { if (nq < 4096) { qT[nq] = t; qI[nq] = i; qK[nq++] = k || 1; } };
/* Nodes along the quickest way from one road node to another, for one vehicle */
S.path = (a, b, lorry) => {
  if (a < 0 || b < 0) return null; if (a === b) return [a];
  q0(); qAdd(b, 0, 1); if (flood(60000, false, a, true, lorry ? lorryC() : null) < 0) return null;
  const o = [a]; let t = a; while (t !== b && o.length < 700) { t = prev[t]; if (t < 0) return null; o.push(t); }
  return o;
};

/* ---------- Seasons, weather, water level ---------- */
const TEMP = [15, 19, 26, 33, 39, 40, 34, 32, 31, 27, 21, 16];
S.seasonal = arr => { const y = (9 + S.t / 24) % 12, i = Math.floor(y), f = y - i; return U.lerp(arr[i], arr[(i + 1) % 12], U.smooth(.35, 1, f)); };
let lastLev = 9, lastWall = -1;
function env() {
  const m = S.mon(), h = S.hr(), y = (9 + S.t / 24) % 12;
  S.temp = S.seasonal(TEMP) + 5 * Math.sin((h - 9) / 24 * 6.283) - S.rain * 5;
  const wet = m >= 6 && m <= 8;
  if (S.rainLeft > 0) S.rainLeft -= D.TICK;
  else {
    S.rainT = 0;
    if (rnd() < (wet ? .035 : m === 5 || m === 0 ? .004 : .0012)) { S.rainT = wet ? .45 + rnd() * .55 : .3 + rnd() * .25; S.rainLeft = wet ? 3 + rnd() * 9 : 2 + rnd() * 3; }
  }
  S.rain += U.clamp(S.rainT - S.rain, -.02, .02);
  const cold = m === 11 || m === 0 ? 1 : m === 1 || m === 10 ? .4 : 0, night = h > 21 ? (h - 21) / 3 : h < 7 ? 1 : h < 11 ? (11 - h) / 4 : 0;
  S.fog += (cold * night * (.65 + .35 * Math.sin(S.monAbs() * 9.1)) - S.fog) * .03;
  const rise = U.smooth(5.7, 7.5, y) * (1 - U.smooth(8.2, 9.6, y)), low = U.smooth(3, 4.8, y) * (1 - U.smooth(5.4, 6.4, y));
  const lev = Math.min(.25, -.25 + rise * S.sev * (1 + S.m('flood')) - low * .07);
  S.level = lev;
  S.fest = D.FEST.find(f => f.m === m) || null;
  if (Math.abs(lev - lastLev) > .006 || lastWall !== W.rev.b) { lastLev = lev; lastWall = W.rev.b; spreadFlood(lev); }
}
const fq = new Int32Array(T2);
function spreadFlood(lev) {
  const f = S.fl, K = W.kind; let n = 0, any = 0; f.fill(0);
  if (lev > -.02) {
    for (let t = 0; t < T; t++) if (K[t] === 1) { f[t] = 1; fq[n++] = t; }
    for (let i = 0; i < n; i++) { const t = fq[i]; for (let d = 0; d < 4; d++) { const q = W.nbr(t, d); if (q < 0 || f[q] || W.wall[q] === 1) continue; if (W.H(q % N + .5, (q / N | 0) + .5) < lev) { f[q] = 1; fq[n++] = q; if (!K[q]) any++; } } }
  }
  let wh = 0;
  for (let b = 0; b < W.nb; b++) if (W.bt[b]) { let w = 0; const x = W.bx[b], z = W.bz[b]; for (let j = 0; j < W.bh[b]; j++) for (let i = 0; i < W.bw[b]; i++) { const t = (z + j) * N + x + i; if (f[t] && !K[t]) w = 1; } W.bwet[b] = w; if (w && W.bt[b] === 1) wh++; }
  if (wh > 0 && !S.wetHomes && S.pop > 0) S.note('bad', 'The Ganga is over its bank', wh + (wh === 1 ? ' home is' : ' homes are') + ' under water', { b: S.anyWet() });
  S.wetHomes = wh; S.floodRev++;
  if (any || S.wasWet) costs(); S.wasWet = any;
}
S.anyWet = () => { for (let b = 0; b < W.nb; b++) if (W.bt[b] === 1 && W.bwet[b]) return b; return -1; };

/* ---------- Road costs from traffic ---------- */
function costs() {
  W.net(); const rm = 1 + S.m('road') - (S.cows || 0) * .004, wet = 1 - S.rain * .15 - S.fog * .12;
  let jl = 0, jw = 0, worst = 0, wa = -1;
  for (let n = 0; n < T2; n++) {
    const c = W.road[n]; if (!c) { S.vc[n] = 0; continue; }
    const t = n & TM, up = n >= T, R = up ? D.FLYR[W.lev[t]] || D.FLYR[1] : D.ROAD[c], deg = W.deg(W.rm[n]); let cap = R.cap * rm * (up && W.lev[t] === 2 ? 1 : wet);
    if (deg > 2) cap *= .72 * (up ? 1 : W.junc[t] === 1 ? 1.3 : W.junc[t] === 2 ? 1.6 : 1); else if (W.no[n] & 15) cap *= 1.35;
    const rail = !up && W.rail[t] && !W.xing[t]; if (rail) cap *= .42; if (!up && W.ramp[t]) cap *= .62; if (S.rules[W.loc[t]] >> RB.lorry & 1) cap *= 1.15;
    const v = S.load[n] / cap; S.vc[n] = v; jl += S.load[n]; jw += S.load[n] * Math.max(0, v - .85);
    if (v > worst) { worst = v; wa = n; }
    let k = R.cost * W.len[n] * (1 + .8 * Math.min(7, v * v * v)); if (!up && S.fl[t] && !W.kind[t]) k *= 5; if (rail) k += 14;
    S.tc[n] = U.clamp(Math.round(k * .55 + S.tc[n] * .45), 1, 200);
  }
  S.jam = jl ? jw / jl : 0; S.jamAt = worst > .95 ? wa : -1; S.jamV = worst; lorryOld = true;
}
/* Lorries see the same roads, but localities that ban them look very slow */
const lc = new Uint8Array(T2); let lorryOld = true;
const lorryC = () => { if (!S.rules.some(r => r >> RB.lorry & 1)) return S.tc; if (lorryOld) { lorryOld = false; for (let n = 0; n < T2; n++) lc[n] = W.road[n] && S.rule(n & TM, 'lorry') ? Math.min(200, S.tc[n] + 45) : S.tc[n]; } return lc; };
S.costs = costs;

/* ---------- Networks: which roads are joined, bus and metro reach ---------- */
const revs = { cand: -1, comp: -1, met: -1 };
function networks() {
  if (revs.comp !== W.rev.road) {
    revs.comp = W.rev.road; S.comp.fill(0); let c = 0;
    W.net(); const add = (O, L, a, n) => { for (let i = O[a]; i < O[a + 1]; i++) { const q = L[i]; if (!S.comp[q]) { S.comp[q] = c; fq[n++] = q; } } return n; };
    for (let t = 0; t < T2; t++) if (W.road[t] && !S.comp[t]) { c++; let n = 0; fq[n++] = t; S.comp[t] = c; for (let i = 0; i < n; i++) { n = add(W.FO, W.FL, fq[i], n); n = add(W.BO, W.BL, fq[i], n); } }
    strong();
    walkFrom(S.busD, t => W.stop[t] && W.road[t], 5); costs();
  }
  const key = W.rev.metro * 1000 + W.rev.road % 1000;
  if (revs.met !== key) {
    revs.met = key; S.metS.fill(0); let c = 0; const cnt = []; S.metroStn = 0;
    for (let t = 0; t < T; t++) if (W.met[t] && !S.metS[t]) { c++; let n = 0, st = 0; fq[n++] = t; S.metS[t] = c; for (let i = 0; i < n; i++) { if (W.met[fq[i]] === 2) st++; for (let d = 0; d < 4; d++) if (W.mm[fq[i]] >> d & 1) { const q = fq[i] + W.step[d]; if (!S.metS[q]) { S.metS[q] = c; fq[n++] = q; } } } cnt[c] = st; S.metroStn = Math.max(S.metroStn, st); }
    walkFrom(S.metD, t => W.met[t] === 2 && cnt[S.metS[t]] > 1, 8, S.metS);
  }
}
/* With one-way roads, being joined is not enough: you must be able to come back. Same number = you can go both ways. */
const sc = new Uint16Array(T2), seen2 = new Uint8Array(T2), it2 = new Int32Array(T2), st2 = new Int32Array(T2), od2 = new Int32Array(T2);
function strong() {
  if (!W.anyOne) { S.scc = S.comp; S.main = 0; return; }
  const { FO, FL, BO, BL } = W; seen2.fill(0); sc.fill(0); let k = 0, c = 0, bn = 0;
  for (let r = 0; r < T2; r++) if (W.road[r] && !seen2[r]) { let p = 0; st2[p++] = r; seen2[r] = 1; it2[r] = FO[r]; while (p) { const n = st2[p - 1]; if (it2[n] < FO[n + 1]) { const m = FL[it2[n]++]; if (!seen2[m]) { seen2[m] = 1; it2[m] = FO[m]; st2[p++] = m; } } else { od2[k++] = n; p--; } } }
  while (k--) { const r = od2[k]; if (sc[r]) continue; c++; let n = 0; fq[n++] = r; sc[r] = c; for (let i = 0; i < n; i++) for (let e = BO[fq[i]]; e < BO[fq[i] + 1]; e++) { const m = BL[e]; if (!sc[m]) { sc[m] = c; fq[n++] = m; } } if (n > bn) { bn = n; S.main = c; } }
  S.scc = sc;
}
function walkFrom(out, isSrc, max, carry) {
  out.fill(255); let n = 0; for (let t = 0; t < T; t++) if (isSrc(t)) { out[t] = 0; fq[n++] = t; }
  for (let i = 0; i < n; i++) { const t = fq[i]; if (out[t] >= max) continue; for (let d = 0; d < 4; d++) { const q = W.nbr(t, d); if (q < 0 || out[q] !== 255 || (!W.road[q] && !W.bid[q] && !W.zone[q])) continue; out[q] = out[t] + 1; if (carry && !W.met[q]) carry[q] = carry[t]; fq[n++] = q; } }
}

/* ---------- Services ---------- */
const ratio = S.ratio = new Float32Array(MB);
const svcB = D.SVC.map(() => []);
const works = b => W.bs[b] === 1 && !W.bwet[b];
function service(s) {
  const k = D.SVC[s]; q0(); svcB[s] = [];
  for (let b = 0; b < W.nb; b++) { const d = B[W.bt[b]]; if (d && d.svc === k && works(b) && W.ba[b] >= 0) { qAdd(W.ba[b], b, 1000 / (d.reach * 8)); svcB[s].push(b); ratio[b] = 0; } }
  const DD = S.svD[s], SS = S.svS[s];
  if (!nq) { DD.fill(65535); SS.fill(0); S.cover[k] = 0; for (const b of svcB[s]) W.bg[b] = 0; return; }
  flood(1000, true); DD.set(dist);
  for (let i = 0; i < nOrd; i++) SS[order[i]] = qI[srcI[order[i]]] + 1;
  const all = k === 'water', hot = all ? 1 + U.sat((S.temp - 32) / 40) : 1; let pop = 0, got = 0;
  for (let b = 0; b < W.nb; b++) { const ty = W.bt[b], a = W.ba[b]; if (!ty || a < 0 || W.bs[b] !== 1 || DD[a] > 1000) continue; if (ty === 1) ratio[SS[a] - 1] += W.bo[b] * hot * (all ? (S.rule(plotB(b), 'rain') ? .7 : 1) : k === 'safai' && S.rule(plotB(b), 'bins') ? .65 : 1); else if (all) ratio[SS[a] - 1] += W.be[b] * (ty === 3 ? 1.2 : .3); }
  for (const b of svcB[s]) { const d = B[W.bt[b]]; let c = d.cap; if (d.near === 'river') c *= U.clamp(S.river / 55, .3, 1); if (!W.bon[b]) c *= .5; c *= Math.max(.2, fundK(S.fund[k])); ratio[b] /= c; W.bg[b] = ratio[b]; }
  for (let b = 0; b < W.nb; b++) if (W.bt[b] === 1 && W.bs[b] === 1) { pop += W.bo[b]; got += W.bo[b] * S.q(s, b); }
  S.cover[k] = pop ? got / pop : 0;
}
/* The building that serves plot a with service s. -1 when there is none, or when it was demolished a moment ago */
const source = (s, a) => { if (a < 0 || S.svD[s][a] > 1000) return -1; const b = S.svS[s][a] - 1, d = b >= 0 ? B[W.bt[b]] : null; return d && d.svc === D.SVC[s] ? b : -1; };
/* How well service s reaches building b, 0 to 1 */
S.q = (s, b) => {
  const a = W.ba[b], src = source(s, a); if (src < 0) return 0;
  const d = S.svD[s][a], r = ratio[src]; return (d < 600 ? 1 : 1 - (d - 600) / 400 * .65) * (r > 1 ? 1 / r : 1);
};

/* ---------- Power, with block-wise cuts when short ---------- */
const feedD = new Float32Array(256);
S.need = b => { const ty = W.bt[b], sun = ty < 4 && S.rule(plotB(b), 'sun') ? .65 : 1; if (ty === 1) return W.bo[b] * .0007 * sun; if (ty === 2) return (W.be[b] * .0016 + .001) * sun; if (ty === 3) return (W.be[b] * .0026 + .001) * sun; const d = B[ty]; return d.mw ? 0 : .004 + (d.jobs || 0) * .0016; };
function power() {
  const sup = {}, dem = {}, hot = (1 + U.sat((S.temp - 30) / 14) * .3) * (1 + S.m('power')), dim = 1 - S.fog * .4 - S.rain * .4;
  for (let b = 0; b < W.nb; b++) { const ty = W.bt[b], a = W.ba[b]; if (!ty) continue; if (a < 0 || W.bs[b] !== 1) { W.bon[b] = 0; continue; } const c = S.comp[a], d = B[ty]; if (d.mw) { if (works(b)) sup[c] = (sup[c] || 0) + d.mw * (d.k === 'solar' ? dim : 1); W.bon[b] = 1; } else dem[c] = (dem[c] || 0) + S.need(b) * hot; }
  let s = 0, q = 0, cutAll = 0;
  for (const c in dem) {
    const su = sup[c] || 0, de = dem[c]; s += su; q += de; const cut = new Uint8Array(256);
    if (su <= 0) cut.fill(1);
    else if (de > su) {
      feedD.fill(0);
      for (let b = 0; b < W.nb; b++) if (W.bt[b] && W.ba[b] >= 0 && S.comp[W.ba[b]] == c && !prot(b)) feedD[(W.bx[b] >> 3) + (W.bz[b] >> 3) * 16] += S.need(b) * hot;
      let over = de - su, i = Math.floor(S.t / 2.5) * 37;
      for (let n = 0; n < 256 && over > 0; n++, i += 1) { const k = (i * 101) & 255; if (feedD[k] > 0) { cut[k] = 1; over -= feedD[k]; } }
    }
    for (let b = 0; b < W.nb; b++) if (W.bt[b] && W.bs[b] === 1 && W.ba[b] >= 0 && S.comp[W.ba[b]] == c && !B[W.bt[b]].mw) { const on = cut[(W.bx[b] >> 3) + (W.bz[b] >> 3) * 16] && !(su > 0 && prot(b)) ? 0 : 1; W.bon[b] = on; if (!on) cutAll++; }
  }
  for (const c in sup) if (!(c in dem)) s += sup[c];
  S.pw.sup = s; S.pw.dem = q; S.pw.cut = cutAll; S.viewRev++;
}
const prot = b => { const k = B[W.bt[b]].svc; return k === 'health' || k === 'water'; };

/* ---------- Work, shopping and the trips they make ---------- */
let cp = null, passN = 0;
const flow = new Float32Array(T2), left = new Int32Array(MB), eNew = new Uint16Array(MB), rNew = new Float32Array(MB), tSum = new Float32Array(MB);
S.workers1 = b => Math.round(W.bo[b] * .42);
/* How this many people make a trip. Returns road space used, and counts bus and metro riders. */
function split(a, w, d, n) {
  if (d < 34) return n * .03;
  let car = n;
  if (cp.met && S.metD[a] !== 255 && S.metD[w] !== 255 && S.metS[a] === S.metS[w]) { const m = car * (S.ride ? .68 : .55); cp.metR += m; car -= m; }
  if (cp.bus > 0 && S.busD[a] !== 255 && S.busD[w] !== 255) { const m = car * (S.ride ? .56 : .42) * cp.bus; cp.busR += m; car -= m * .93; }
  return car * .46 * (S.rule(a, 'car') ? .67 : 1);
}
S.modeOf = (a, w, d, r) => {
  if (d < 34) return 'walk';
  if (S.metroStn > 1 && S.metD[a] !== 255 && S.metD[w] !== 255 && S.metS[a] === S.metS[w]) { if (r < .55) return 'metro'; r = (r - .55) / .45; }
  if (S.busQ > 0 && S.busD[a] !== 255 && S.busD[w] !== 255) { if (r < .42 * S.busQ) return 'bus'; }
  r = (r * 7.13) % 1; return r < .42 ? 'bike' : r < .66 ? 'erick' : r < .74 ? 'cycle' : 'car';
};
function startPass() {
  const list = []; let res = 0;
  for (let b = 0; b < W.nb; b++) { left[b] = 0; eNew[b] = 0; rNew[b] = 0; tSum[b] = 0; if (!W.bt[b] || W.bs[b] !== 1) continue; if (W.bt[b] === 1) left[b] = S.workers1(b); else if (W.bc[b] > 0 && W.ba[b] >= 0) list.push(b); }
  for (const w of list) { const o = S.od[w]; if (!o) continue; for (let i = 0; i < o.length; i += 3) { const h = o[i]; if (W.bt[h] !== 1 || W.bs[h] !== 1 || S.gen[h] !== o[i + 2] || W.ba[h] < 0) { o[i + 1] = 0; continue; } o[i + 1] = Math.min(o[i + 1], left[h]); left[h] -= o[i + 1]; res += o[i + 1]; } }
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), q = list[i]; list[i] = list[j]; list[j] = q; }
  cp = { list, i: 0, turn: ++passN, load: new Float32Array(T2), hod: [], metR: 0, busR: 0, met: S.metroStn > 1, bus: S.busQ || 0 };
}
S.busQ = 0;
function passStep() {
  const w = cp.list[cp.i++], a = W.ba[w], ty = W.bt[w];
  if (W.bs[w] !== 1 || a < 0 || !W.bt[w]) return;
  q0(); qAdd(a, 0, 1); flood(760, false, undefined, !W.anyOne || (w + cp.turn & 1) === 1); const my = S.scc[a];      // half the city is on its way to work, half on its way home
  const cap = Math.floor(W.bc[w] * (W.bwet[w] ? 0 : 1) * (ty === 3 ? U.clamp(1 + S.m('ind'), .5, 1.2) : 1)), old = S.od[w] || [], od = []; let fill = 0;
  const give = (h, n, d) => {
    od.push(h, n, S.gen[h]); fill += n; eNew[h] += n; tSum[h] += n * d;
    (cp.hod[h] || (cp.hod[h] = [])).push(w, n, d);
    flow[W.ba[h]] += split(W.ba[h], a, d, n);
  };
  for (let i = 0; i < old.length; i += 3) {
    let n = old[i + 1]; const h = old[i]; if (!n) continue; if (!W.bt[h] || S.gen[h] !== old[i + 2] || W.ba[h] < 0) continue;
    const d = dist[W.ba[h]]; if (d > 60000 || S.scc[W.ba[h]] !== my) { left[h] += n; continue; }
    if (d > 440) { const q = Math.ceil(n * .12); n -= q; left[h] += q; }
    const k = Math.min(n, cap - fill); if (k < n) left[h] += n - k; if (k > 0) give(h, k, d);
  }
  let need = cap - fill; const shop = ty === 2 || W.bt[w] === ID.gol || W.bt[w] === ID.chaat; let cust = 0;
  if (need > 0 || shop) for (let i = 0; i < nOrd; i++) {
    const t = order[i], d = dist[t]; if (need <= 0 && (!shop || d > 260)) break;
    if (t >= T || S.scc[t] !== my) continue;
    for (let h = W.accHead[t]; h >= 0; h = W.accNext[h]) {
      if (W.bt[h] !== 1 || W.bs[h] !== 1) continue;
      if (need > 0 && left[h] > 0) { const n = Math.min(need, left[h], 2 + Math.ceil(cap * .3)); left[h] -= n; need -= n; give(h, n, d); }
      if (shop && d <= 260) { const att = W.bc[w] * Math.exp(-d / 95); rNew[h] += att; if (S.reach[h] > 0) { const c = W.bo[h] * .5 * att / Math.max(S.reach[h], att); cust += c; flow[t] += c * (d < 34 ? .01 : .1); } }
    }
  }
  S.od[w] = od; W.be[w] = fill;
  if (shop) { const tr = S.jobsC ? S.tour * W.bc[w] / S.jobsC : 0; W.bg[w] = W.bg[w] * .45 + (cust + tr) * .55; }
  for (let k = nOrd - 1; k >= 0; k--) { const t = order[k], f = flow[t]; if (f) { cp.load[t] += f; const p = prev[t]; if (p >= 0) flow[p] += f; flow[t] = 0; } }
}
function endPass() {
  q0(); const map = W.map;                                   // lorries: mills to the station and the highway ends
  for (const L of map.road) for (const e of [L[0], L[L.length - 1]]) { const t = e[1] * N + e[0]; if (W.road[t]) qAdd(t, 0, 1); }
  for (let b = 0; b < W.nb; b++) if (W.bt[b] === ID.station && W.ba[b] >= 0) qAdd(W.ba[b], 0, 1);
  if (nq) { flood(4000, false, undefined, true, lorryC()); for (let b = 0; b < W.nb; b++) { const a = W.ba[b]; if (W.bs[b] === 1 && a >= 0 && dist[a] < 60000) { if (W.bt[b] === 3) flow[a] += W.be[b] * .16; else if (W.bt[b] === 1) flow[a] += W.bo[b] * .02; } } for (let k = nOrd - 1; k >= 0; k--) { const t = order[k], f = flow[t]; if (f) { cp.load[t] += f; const p = prev[t]; if (p >= 0) flow[p] += f; flow[t] = 0; } } }
  const thru = [0, 0, 0, 26]; let emp = 0;
  for (let n = 0; n < T2; n++) S.load[n] = W.road[n] ? S.load[n] * .5 + (cp.load[n] + thru[W.road[n]] * (n < T && W.lev[n] === 1 ? .15 : n < T && S.rule(n, 'lorry') ? .1 : .5)) * .5 : 0;
  for (let b = 0; b < W.nb; b++) if (W.bt[b] === 1) { W.be[b] = eNew[b]; emp += eNew[b]; S.cmt[b] = eNew[b] ? tSum[b] / eNew[b] / 8 : 0; S.reach[b] = rNew[b]; }
  S.hod = cp.hod; S.employed = emp; S.metR = cp.metR; S.busR = cp.busR; S.busQ = S.busCap > 0 ? U.clamp(S.busCap / Math.max(60, cp.busR || 60), .15, 1) : 0;
  cp = null; costs(); S.viewRev++; S.passes = (S.passes || 0) + 1;
}
/* Do a slice of commute work, at most ms milliseconds */
S.work = ms => {
  const t0 = performance.now(); if (!cp) startPass();
  while (cp && performance.now() - t0 < ms) { if (cp.i < cp.list.length) passStep(); else endPass(); if (!cp) return; }
};
S.fullPass = n => { for (let i = 0; i < n; i++) { if (!cp) startPass(); while (cp) { if (cp.i < cp.list.length) passStep(); else endPass(); } } };

/* Who uses a road: every daily trip whose quickest way runs over node n */
S.users = n => {
  if (!W.road[n]) return null; const out = { n, trips: 0, from: {}, to: {}, homes: new Map(), works: new Map(), flow: new Float32Array(T2), max: 0 };
  const go = back => { q0(); qAdd(n, 0, 1); flood(900, false, undefined, back); return { d: dist.slice(), p: prev.slice(), o: order.slice(0, nOrd), f: new Float32Array(T2) }; };
  const I = go(true), O = go(false), tc = S.tc, ok = (a, w, d) => I.d[a] < 60000 && O.d[w] < 60000 && I.d[a] + O.d[w] - (a === n ? 0 : 0) - tc[w] + tc[n] <= d + 3 + d * .04;
  for (let h = 0; h < W.nb; h++) { const L = S.hod[h]; if (!L || W.bt[h] !== 1) continue; const a = W.ba[h]; if (a < 0) continue; for (let i = 0; i < L.length; i += 3) { const w = L[i], c = L[i + 1], b = W.ba[w]; if (!W.bt[w] || b < 0) continue; let k = 0; if (ok(a, b, L[i + 2])) { k++; I.f[a] += c; O.f[b] += c; } if (ok(b, a, L[i + 2] - tc[a] + tc[b])) { k++; I.f[b] += c; O.f[a] += c; } if (!k) continue; out.trips += c * k; out.homes.set(h, (out.homes.get(h) || 0) + c); out.works.set(w, (out.works.get(w) || 0) + c); const x = W.addr(plotB(h)), y = W.addr(plotB(w)); out.from[x] = (out.from[x] || 0) + c; out.to[y] = (out.to[y] || 0) + c; } }
  for (const Q of [I, O]) for (let i = Q.o.length - 1; i >= 0; i--) { const t = Q.o[i], f = Q.f[t]; if (!f) continue; out.flow[t] += f; const p = Q.p[t]; if (p >= 0) Q.f[p] += f; }
  for (let t = 0; t < T2; t++) if (t !== n && out.flow[t] > out.max) out.max = out.flow[t];
  out.other = U.sat(1 - out.trips * .23 / Math.max(1, S.load[n]));
  const top = o => Object.entries(o).sort((a, b) => b[1] - a[1]); out.from = top(out.from); out.to = top(out.to); return out;
};

/* ---------- Air and land value ---------- */
const tmp = f32(), emi = f32();
function blur(a, r) {
  const k = 1 / (2 * r + 1);
  for (let z = 0; z < N; z++) { const o = z * N; let s = 0; for (let i = -r; i <= r; i++) s += a[o + U.clamp(i, 0, N - 1)]; for (let x = 0; x < N; x++) { tmp[o + x] = s * k; s += a[o + Math.min(N - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } }
  for (let x = 0; x < N; x++) { let s = 0; for (let i = -r; i <= r; i++) s += tmp[U.clamp(i, 0, N - 1) * N + x]; for (let z = 0; z < N; z++) { a[z * N + x] = s * k; s += tmp[Math.min(N - 1, z + r + 1) * N + x] - tmp[Math.max(0, z - r) * N + x]; } }
}
function airAndValue() {
  emi.fill(0); const tech = S.count('inst') ? .65 : 1, win = S.seasonal([1.5, 1.2, 1, 1, 1, .9, .55, .5, .6, 1, 1.35, 1.5]) * (1 + S.m('air')) * (S.fest && S.fest.k === 'diwali' ? 1.2 : 1);
  for (let b = 0; b < W.nb; b++) { const ty = W.bt[b]; if (!ty || W.bs[b] !== 1) continue; const t = (W.bz[b] + (W.bh[b] >> 1)) * N + W.bx[b] + (W.bw[b] >> 1); if (ty === 3) emi[t] += [0, 14, 24, 80, 30][W.bl[b]] * tech * (.3 + .7 * W.be[b] / Math.max(1, W.bc[b])); else if (B[ty].pol) emi[t] += B[ty].pol * 16; }
  for (let t = 0; t < T; t++) { if (W.road[t]) emi[t] += S.load[t] * .018; if (W.lev[t] === 1) emi[t] += S.load[t + T] * .018; if (emi[t] > 0 && W.road[t] && S.rule(t, 'lorry')) emi[t] *= .7; if (W.tree[t]) emi[t] -= W.tree[t] * .7; }
  for (let b = 0; b < W.nb; b++) { const d = B[W.bt[b]]; if (d && d.cat === 'places') { const c = d.clean || (d.val ? d.val[0] * .4 : 0); if (c) emi[W.bz[b] * N + W.bx[b]] -= c * 2; } }
  blur(emi, 2); blur(emi, 4); blur(emi, 3); let p = 0, a = 0;
  for (let t = 0; t < T; t++) S.air[t] += (U.clamp(emi[t] * win * 5.5 * (S.rule(t, 'green') ? .75 : 1), 0, 100) - S.air[t]) * .3;
  const V = S.val, SD = W.SD, N1 = N + 1, rv = (S.river - 42) * .3;
  for (let t = 0; t < T; t++) {
    const x = t % N, z = t / N | 0, sd = SD[z * N1 + x]; let v = 24;
    if (sd < 9 && sd > 0) v += rv * (1 - sd / 9);
    if (S.metD[t] < 9) v += 14 - S.metD[t]; if (S.busD[t] < 6) v += 3; v -= S.air[t] * .35; if (W.tree[t]) v += 2; const ru = S.rules[W.loc[t]]; if (ru) { if (ru >> RB.low & 1) v += 5; if (ru >> RB.green & 1) v += 3; } if (W.lev[t] === 1) v -= 6;
    tmp2[t] = v;
  }
  for (let b = 0; b < W.nb; b++) { const d = B[W.bt[b]]; if (d && d.val && W.bs[b] === 1) spread(W.bx[b] + W.bw[b] / 2, W.bz[b] + W.bh[b] / 2, d.val[0] * (d.com ? 1 : 1), d.val[1]); }
  for (let t = 0; t < T; t++) if (W.wall[t] === 2) spread(t % N + .5, (t / N | 0) + .5, 2.2 * U.clamp(S.river / 50, .3, 1.5), 7);
  for (let t = 0; t < T; t++) V[t] = U.clamp(tmp2[t], 0, 100);
  for (let b = 0; b < W.nb; b++) if (W.bt[b] === 1) { p += W.bo[b]; a += W.bo[b] * S.air[W.bz[b] * N + W.bx[b]]; }
  S.aqi = p ? a / p : 0;
}
const tmp2 = f32();
function spread(cx, cz, v, r) {
  for (let z = Math.max(0, Math.floor(cz - r)); z <= Math.min(N - 1, cz + r); z++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(N - 1, cx + r); x++) { const d = Math.hypot(x + .5 - cx, z + .5 - cz); if (d < r) tmp2[z * N + x] += v * (1 - d / r * .7); }
}

/* ---------- How a home feels, and exactly why ---------- */
const part = (o, k, v, t, fix) => { o.push({ k, v, t, fix }); };
const sName = b => B[W.bt[b]].n;
function svcPart(o, s, b, lo, hi, k, fixS, fixB, what) {
  const q = S.q(s, b), v = U.lerp(lo, hi, q) * k; if (Math.abs(v) < .4) return;
  const a = W.ba[b], src = source(s, a), d = src < 0 ? 65535 : S.svD[s][a]; let t;
  if (src < 0) t = 'No ' + what + ' within reach';
  else { const r = ratio[src]; t = r > 1.05 ? sName(src) + ' is at ' + Math.round(r * 100) + '% load' : d > 600 ? what[0].toUpperCase() + what.slice(1) + ' is far, ' + Math.round(d / 1000 * B[W.bt[src]].reach) + ' min away' : 'Good ' + what; }
  part(o, D.SVC[s], v, t, v < 0 ? (S.pop > 1500 && S.open(B[ID[fixB]]) ? fixB : fixS) : null);
}
S.parts = b => {
  const o = [], p = S.pop, a = W.ba[b], t = W.bz[b] * N + W.bx[b], ramp = (lo, hi) => U.smooth(lo, hi, p);
  if (a < 0) part(o, 'jam', -30, 'No road reaches this house', 'gali');
  if (W.bwet[b]) part(o, 'flood', -36, 'The house is standing in flood water', 'bund');
  svcPart(o, 0, b, -26, 6, 1, 'bore', 'tanki', 'water');
  const sh = a >= 0 && S.pw.dem > 0 ? U.sat(1 - S.pw.sup / S.pw.dem) : 0;
  if (!W.bon[b] || sh > .02) part(o, 'power', S.pw.sup <= 0 ? -24 : -8 - sh * 26, S.pw.sup <= 0 ? 'No power at all' : 'Power cuts: the city is ' + Math.round(sh * 100) + '% short', S.best > 800 ? 'solar' : 'sub'); else part(o, 'power', 4, 'Steady power');
  const w = S.workers1(b), un = w ? 1 - Math.min(1, W.be[b] / w) : 0, c = S.cmt[b];
  if (S.passes > 1 && W.bo[b] > 2) {
    if (un > .12) part(o, 'jobs', -15 * un, Math.round(un * 100) + '% of workers here have no job', S.dem[1] > S.dem[2] ? 'zC' : 'zI');
    if (W.be[b]) part(o, 'jam', c < 10 ? 7 : c < 18 ? 3 : c < 28 ? -2 : c < 40 ? -8 : -15, 'Average trip to work: ' + Math.max(1, Math.round(c)) + ' min', c >= 28 ? 'traffic' : null);
    const sr = S.reach[b]; part(o, 'shops', sr < 2 ? -6 : sr < 12 ? 0 : 4, sr < 2 ? 'No bazaar within 30 minutes' : 'Bazaar nearby', sr < 2 ? 'zC' : null);
  }
  svcPart(o, 5, b, -12, 4, ramp(250, 900), 'safai', 'safai', 'garbage rounds');
  svcPart(o, 1, b, -9, 6, ramp(150, 700), 'clinic', 'hosp', 'health care');
  svcPart(o, 2, b, -9, 6, ramp(200, 800), 'school', 'college', 'school');
  svcPart(o, 3, b, -8, 5, ramp(400, 1300), 'chowki', 'thana', 'police');
  svcPart(o, 4, b, -4, 3, ramp(700, 1800), 'fire', 'fire', 'fire station');
  const ai = S.air[t]; if (ai > 9) part(o, 'air', -ai * .24, 'Dirty air, ' + Math.round(ai) + ' out of 100', 'trees'); else part(o, 'air', 3, 'Clean air');
  const vl = S.val[t]; part(o, 'places', U.clamp((vl - 24) * .32, -6, 16), vl > 30 ? 'Pleasant locality' : vl < 20 ? 'Nothing nice nearby' : 'Plain locality', vl < 26 ? 'park' : null);
  const sd = W.SD[W.bz[b] * (N + 1) + W.bx[b]]; if (sd < 9 && (S.river < 32 || S.river > 62)) part(o, 'river', S.river < 32 ? -9 : 6, S.river < 32 ? 'The river smells here' : 'Clean river next door', S.river < 32 ? 'etp' : null);
  if (S.tax.R !== 9) part(o, 'tax', (9 - S.tax.R) * 2.4, 'Home tax at ' + S.tax.R + '%', S.tax.R > 9 ? 'tax' : null);
  if (S.fest) part(o, 'fest', 3, S.fest.n);
  if (W.anyOne && a >= 0 && S.scc[a] !== S.main) part(o, 'jam', -16, 'One-way roads trap this street. Make one of them two-way', 'traffic');
  const ru = S.rules[W.loc[t]]; if (ru) { if (ru >> RB.night & 1) part(o, 'rule', -3, 'Night bazaar: hard to sleep'); if (ru >> RB.lorry & 1) part(o, 'rule', 3, 'No lorries outside the door'); if (ru >> RB.car & 1) { const tr = S.busQ > 0 && S.busD[a] !== 255 || S.metroStn > 1 && S.metD[a] !== 255; part(o, 'rule', tr ? -.6 : -3.5, tr ? 'Odd-even cars, but the bus or metro is close' : 'Odd-even cars, and no bus or metro nearby', tr ? null : 'stop'); } }
  if (S.ride && a >= 0 && (S.busQ > 0 && S.busD[a] !== 255 || S.metroStn > 1 && S.metD[a] !== 255)) part(o, 'rule', 3, 'Buses and metro are free');
  const md = S.m('mood'); if (md) part(o, 'mods', U.clamp(md, -14, 14), S.mods.filter(m => m.k === 'mood').map(m => m.l).slice(0, 3).join(', '));
  const k = U.lerp(.5, 1, U.smooth(250, 1400, S.best)); if (k < 1) for (const q of o) if (q.v < 0) q.v *= k;      // a young town is forgiven more
  return o;
};
S.feel = b => { let s = 52; for (const p of S.parts(b)) s += p.v; return U.clamp(s, 0, 100); };

/* ---------- Growth ---------- */
const cand = [null, [], [], []];
function candidates() {
  const rv = W.rev.zone * 7 + W.rev.road * 3 + W.rev.metro * 5 + W.rev.b; if (revs.cand === rv) return; revs.cand = rv;
  cand[1] = []; cand[2] = []; cand[3] = [];
  for (let t = 0; t < T; t++) if (W.zone[t] && !W.bid[t] && W.canZone(t)) { const a = W.roadNear(t, 2); if (a >= 0) cand[W.zone[t]].push(t); }
}
S.empty = z => cand[z].length;
function demand() {
  let p = 0, hc = 0, jc = 0, ji = 0, js = 0, m = 0, fill = 0;
  for (let b = 0; b < W.nb; b++) { const ty = W.bt[b]; if (!ty) continue; if (ty === 1) { p += W.bo[b]; m += W.bo[b] * W.bm[b]; if (W.bs[b] < 2) hc += W.bc[b]; } else if (W.bs[b] < 2) { if (ty === 2) jc += W.bc[b]; else if (ty === 3) ji += W.bc[b]; else js += W.bc[b]; fill += W.be[b]; } }
  S.locP.fill(0); for (let b = 0; b < W.nb; b++) if (W.bt[b] === 1) S.locP[W.loc[plotB(b)]] += W.bo[b];
  S.pop = p; S.best = Math.max(S.best, p); S.homeCap = hc; S.workers = Math.round(p * .42); S.jobsC = jc; S.jobsI = ji; S.jobs = jc + ji + js; S.filled = fill; S.mood = p ? m / p : S.mood + (60 - S.mood) * .05;
  const w = S.workers, slack = hc ? U.sat((hc - p) / hc) : 0, tx = k => (9 - S.tax[k]) * .05;
  S.dem[0] = U.clamp((S.jobs * 1.06 + 28 - w - (hc - p) * .3) / (w * .14 + 24) + (S.mood - 58) * .012 - slack * .9 + tx('R'), -1, 1);
  S.dem[1] = U.clamp((p * .158 + S.tour * .16 + 9 - jc) / (p * .035 + 9) + tx('C'), -1, 1);
  S.dem[2] = U.clamp((p * .2 + 26 - ji) / (p * .045 + 14) + tx('I') + (w > S.jobs ? .15 : 0), -1, 1);
}
const roadCls = t => { const a = W.roadNear(t, 2); return a < 0 ? 0 : W.road[a]; };
function grow() {
  candidates();
  for (let z = 1; z < 4; z++) {
    const L = cand[z], d = S.dem[z - 1]; if (!L.length || d <= .02) continue;
    let k = d * (.3 + Math.min(4, L.length * .012)); k = Math.floor(k) + (rnd() < k % 1 ? 1 : 0);
    while (k-- > 0 && L.length) {
      let i = Math.floor(rnd() * L.length); const j = Math.floor(rnd() * L.length), sc = q => S.val[L[q]] * (z === 3 ? -1 : 1) + W.road[Math.max(0, W.roadNear(L[q], 1))] * 6; if (sc(j) > sc(i)) i = j;
      const t = L[i]; L[i] = L[L.length - 1]; L.pop(); if (!W.zone[t] || !W.canZone(t)) continue;
      const lv = S.val[t] > 34 && roadCls(t) > 1 && rnd() < .5 ? 2 : 1, b = W.addB(z, t % N, t / N | 0, 1, 1, 2, lv, Math.floor(rnd() * 65536), 0);
      if (b >= 0) { S.gen[b]++; newAcc = 1; S.logB(b); }
    }
  }
}
let newAcc = 0;
S.maxLvl = b => { const a = W.ba[b], m = a < 0 ? 1 : [1, 2, 3, 4][W.road[a]]; return m > 2 && S.rule(plotB(b), 'low') ? 2 : m; };
/* Why a building is not growing taller. Also performs the upgrade when go is true. */
S.upgrade = (b, go) => {
  const ty = W.bt[b], l = W.bl[b], mx = S.maxLvl(b), t = W.bz[b] * N + W.bx[b];
  if (l >= 4) return 'As tall as it gets';
  if (l >= mx) return S.rule(t, 'low') && mx === 2 ? 'The mohalla keeps buildings low' : mx === 2 ? 'A wider road would let it grow' : mx === 3 ? 'Towers need a main road' : 'Needs a road';
  if (l >= 2 && S.val[t] < (l === 2 ? 30 : 44)) return 'Needs a nicer locality: parks, places, clean air';
  if (l === 1 || l === 3) { if (go) { W.bl[b] = l + 1; W.bs[b] = 0; W.bp[b] = .05; W.bc[b] = D.CAP[ty][l + 1]; W.touch(W.bx[b], W.bz[b], 2); S.logB(b); } return ''; }
  const x = W.bx[b], z = W.bz[b];
  for (const [ox, oz] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) {
    const x0 = x + ox, z0 = z + oz; if (x0 < 0 || z0 < 0 || x0 > N - 2 || z0 > N - 2) continue; let ok = 1; const kill = new Set();
    for (let q = 0; q < 4 && ok; q++) { const k = (z0 + (q >> 1)) * N + x0 + (q & 1), c = W.bid[k] - 1; if (W.zone[k] !== ty || W.kind[k] || W.road[k] || W.rail[k] || W.met[k]) ok = 0; else if (c >= 0) { if (W.bt[c] !== ty || W.bw[c] > 1 || W.bl[c] > 2 || W.bs[c] === 3) ok = 0; else kill.add(c); } }
    if (!ok) continue;
    if (go) { let occ = 0, md = 0; for (const c of kill) { occ += W.bo[c]; md += W.bm[c]; S.gen[c]++; W.delB(c); } const n = W.addB(ty, x0, z0, 2, 2, 2, 3, Math.floor(rnd() * 65536), 0); if (n >= 0) { S.gen[n]++; W.bo[n] = occ; W.bm[n] = md / kill.size; newAcc = 1; S.logB(n); } }
    return '';
  }
  return 'Needs a free 2 by 2 block of the same zone';
};

/* ---------- One building's turn ---------- */
let probAcc = {}, probEx = {};
const UH = 1.2, HOURS = [0, 3.5, 6, 12, 20];
const note1 = (k, b, w) => { if (w <= 0) return; probAcc[k] = (probAcc[k] || 0) + w; if (rnd() * probAcc[k] < w) probEx[k] = b; };
function turn(b) {
  const ty = W.bt[b], st = W.bs[b]; if (!ty) return;
  if (st === 0) {
    const a = Math.floor(W.bp[b] * 5); W.bp[b] = Math.min(1, W.bp[b] + UH / (ty < 4 ? HOURS[W.bl[b]] : 5));
    if (W.bp[b] >= 1) { W.bs[b] = 1; W.bq[b] = 0; W.touch(W.bx[b], W.bz[b], 2); } else if (Math.floor(W.bp[b] * 5) !== a) W.touch(W.bx[b], W.bz[b], 2);
    return;
  }
  if (st === 3) return burn(b);
  if (st === 4) { if (++W.bq[b] > 20) { if (ty < 4) S.gone(b); else W.delB(b); newAcc = 1; } return; }
  if (st === 1 && rnd() < 1.6e-5 * (ty === 3 ? 2.5 : 1) * (S.temp > 35 ? 2 : 1) * (S.fest && S.fest.k === 'diwali' ? 1.7 : 1) * (S.pop > 400 ? 1 : 0) * (S.rule(plotB(b), 'alarm') ? .25 : 1)) { W.bs[b] = 3; W.bq[b] = 0; S.gone0(b); const f = S.q(4, b); S.note('fire', 'Fire in ' + W.addr(W.bz[b] * N + W.bx[b]), f > 0 ? 'An engine is on the way' : 'No fire station can reach it', { b }); if (S.onFire) S.onFire(b); return; }
  if (ty === 1) {
    if (st === 2) { if (S.dem[0] > .1 && rnd() < .05 && S.feel(b) > 42) { W.bs[b] = 1; W.bq[b] = 0; W.bm[b] = 50; W.touch(W.bx[b], W.bz[b], 1); } else if (++W.bq[b] > 260) { S.gone(b); newAcc = 1; } return; }
    const P = S.parts(b); let s = 52; for (const p of P) { s += p.v; if (p.v < -4) note1(p.k, b, -p.v * W.bo[b]); } s = U.clamp(s, 0, 100);
    W.bm[b] += (s - W.bm[b]) * .16; const m = W.bm[b], dry = S.q(0, b) <= 0 || S.pw.sup <= 0, cap = Math.ceil(W.bc[b] * (dry && W.bl[b] < 3 ? .45 : 1)); let o = W.bo[b];
    if (m > 33 && S.dem[0] > -.75 && o < cap) o = Math.min(cap, o + Math.ceil((cap - o) * .22)); else if (m < 27 && W.bq[b] > 10) { const k = o * U.lerp(.004, .02, (27 - m) / 27); o = Math.max(0, o - Math.floor(k) - (rnd() < k % 1 ? 1 : 0)); }      // half a month of patience, then a few at a time
    W.bo[b] = o; W.bq[b] = m < 27 ? W.bq[b] + 1 : 0;
    if (W.bq[b] > 24 && o < cap * .25) { W.bs[b] = 2; W.bo[b] = 0; W.bq[b] = 0; W.touch(W.bx[b], W.bz[b], 1); S.left = (S.left || 0) + 1; return; }
    if (o > cap * .85 && m > 56 && S.dem[0] > .04 && rnd() < .035) S.upgrade(b, true);
  } else if (ty < 4) {
    if (st === 2) { if (S.dem[ty - 1] > .15 && rnd() < .04) { W.bs[b] = 1; W.bq[b] = 0; W.touch(W.bx[b], W.bz[b], 1); } else if (++W.bq[b] > 260) { S.gone(b); newAcc = 1; } return; }
    if (!(S.passes > 2)) return;
    const staff = W.be[b] / Math.max(1, W.bc[b]), trade = ty === 2 ? W.bg[b] / (W.bc[b] * 3.2) : 1, bad = staff < .2 || trade < .22 || W.ba[b] < 0;
    if (ty === 2 && trade < .5) note1('shops', b, W.bc[b] * 4 * (.6 - trade)); if (staff < .5) note1('staff', b, W.bc[b] * 3 * (.6 - staff));
    W.bq[b] = bad ? W.bq[b] + 1 : W.bq[b] >> 1;
    if (W.bq[b] > 60) { W.bs[b] = 2; W.bq[b] = 0; W.be[b] = 0; W.touch(W.bx[b], W.bz[b], 1); return; }
    if (staff > .75 && trade > (ty === 2 ? .9 : 0) && S.dem[ty - 1] > .04 && rnd() < .035) S.upgrade(b, true);
  }
}
S.gone = b => { S.gen[b]++; S.logDel(b); W.delB(b); };
S.gone0 = b => { W.touch(W.bx[b], W.bz[b], 1); };
function burn(b) {
  W.bq[b]++; const a = W.ba[b], src = source(4, a), d = src < 0 ? 65535 : S.svD[4][a], hrs = W.bq[b] * UH, eta = src >= 0 ? 1.5 + d / 1000 * B[W.bt[src]].reach / 9 : 99;
  if (hrs > eta) { W.bs[b] = 1; W.bq[b] = 0; W.bm[b] = Math.max(20, W.bm[b] - 12); W.touch(W.bx[b], W.bz[b], 1); S.note('good', 'Fire put out', 'The engine reached in time', { b }); }
  else if (hrs > 6) { W.bs[b] = 4; W.bq[b] = 0; W.bo[b] = 0; W.be[b] = 0; W.touch(W.bx[b], W.bz[b], 1); S.note('bad', 'A building burned down', src < 0 ? 'No fire station within reach of ' + W.addr(W.bz[b] * N + W.bx[b]) : 'Traffic held the engine up', { b, fix: 'fire' }); }
}

/* ---------- Money ---------- */
const LVT = [0, 1, 1.06, 1.16, 1.28];
function ledger() {
  const k = S.book = { homes: 0, shops: 0, mills: 0, visitors: 0, tickets: 0, supply: 0, care: 0, transit: 0, places: 0, roads: 0, loan: 0, office: 0, rules: 0 };
  const tr = (S.fest ? S.fest.trade : 1) * (1 + S.m('trade')); let tour = 0, bus = 0, sew = 0, eff = 0, ind = 0;
  const chaat = [];
  for (let b = 0; b < W.nb; b++) { const d = B[W.bt[b]]; if (d && d.trade && W.bs[b] === 1) chaat.push([W.bx[b], W.bz[b], d.trade]); }
  for (let b = 0; b < W.nb; b++) {
    const ty = W.bt[b]; if (!ty) continue; const on = W.bs[b] === 1, d = B[ty];
    if (ty === 1) { if (on || W.bo[b]) k.homes += W.bo[b] * 78 * LVT[W.bl[b]]; }
    else if (ty === 2) { if (on) { let q = tr; for (const c of chaat) if (Math.abs(c[0] - W.bx[b]) < 8 && Math.abs(c[1] - W.bz[b]) < 8) { q *= c[2]; break; } k.shops += W.be[b] * 250 * U.clamp(W.bg[b] / (W.bc[b] * 3.2), .15, 1.3) * q * (S.rule(plotB(b), 'night') ? 1.25 : 1) * (W.bon[b] ? 1 : .6) * LVT[W.bl[b]]; } }
    else if (ty === 3) { if (on) { const e = W.be[b] * (W.bl[b] === 4 ? .5 : 1); ind += e; k.mills += W.be[b] * 270 * (W.bon[b] ? 1 : .45) * (W.bwet[b] ? 0 : 1) * LVT[W.bl[b]] * (S.rule(plotB(b), 'lorry') ? .85 : 1); } }
    else { if (d.cat) k[d.cat] += d.up * (d.svc ? S.fund[d.svc] : d.bus ? S.fund.transit : 1); if (on) { if (d.tour) tour += d.tour; if (d.bus) bus += d.bus * fundK(S.fund.transit); if (d.treatS) sew += d.treatS * (W.bon[b] && !W.bwet[b] ? 1 : .3); if (d.treatI) eff += d.treatI * (W.bon[b] && !W.bwet[b] ? 1 : .3); } }
  }
  let gau = 0; for (let b = 0; b < W.nb; b++) if (W.bt[b] === ID.gau && W.bs[b] === 1) gau += B[ID.gau].cows; S.cows = S.pop < 60 ? 0 : Math.max(0, Math.round(U.clamp(1 + S.pop / 420, 0, 24) + S.m('cows') - gau));
  let gh = 0; for (let t = 0; t < T; t++) { if (W.road[t]) k.roads += [0, 40, 90, 220][W.road[t]] * (W.wet(t) ? 4 : 1); if (W.lev[t]) k.roads += W.lev[t] === 1 ? 600 : 900; if (W.stop[t]) k.transit += 1000; if (W.met[t]) k.transit += W.met[t] === 2 ? 9000 : 700; if (W.wall[t] === 2) { gh++; k.places += 300; } if (W.wall[t] === 1) k.supply += 150; }
  k.roads = Math.max(0, k.roads - (W.hwy || 0));      // the state pays for the old highway
  S.tour = tour * U.lerp(.5, 1.25, S.river / 100) + gh * 5 * (S.river / 60) + (S.done.dolphin ? 300 : 0); if (S.fest) S.tour *= 1.25; if (S.pop < 100) S.tour = 0;
  S.busCap = S.anyStop ? bus : 0; k.homes *= S.tax.R / 9; k.shops *= S.tax.C / 9; k.mills *= S.tax.I / 9; k.visitors = S.tour * 95; k.tickets = S.ride ? 0 : S.busR * 70 + S.metR * 260; for (let l = 0; l < W.locN.length; l++) if (S.rules[l]) for (const r of D.RULES) if (r.c && S.ruleL(l, r.k)) k.rules += r.c * S.locP[l]; k.loan = S.loan * .008 + S.emis(); k.office = S.pop * 15 + .5 * Math.pow(S.pop, 1.42);
  k.inc = k.homes + k.shops + k.mills + k.visitors + k.tickets; k.exp = k.supply + k.care + k.transit + k.places + k.roads + k.loan + k.office + k.rules; k.net = k.inc - k.exp; k.flow = k.net + S.emis();      // flow is what moves by the hour, before the EMIs on the 1st
  const tech = S.count('inst') ? .65 : 1, us = Math.max(0, S.pop - sew), ui = Math.max(0, ind * tech * (1 + S.m('eff')) - eff);
  S.sew = { made: S.pop, clean: Math.min(S.pop, sew), left: us }; S.eff = { made: ind * tech * (1 + S.m('eff')), clean: Math.min(ind, eff), left: ui };
  const mm = S.mon(); S.riverT = U.clamp(88 * Math.exp(-(us * .85 + ui * 6) / 7600) + (mm >= 6 && mm <= 8 ? 6 : 0), 2, 98);
  let any = 0; for (let t = 0; t < T; t++) if (W.stop[t]) any++; S.anyStop = any > 1;
}

/* ---------- Loans ----------
   S.loans holds { k: lender, a: borrowed, p: still owed, r: interest a month, e: EMI, n: EMIs agreed, y: EMIs paid, x: missed in a row, f: EMIs the bank still takes by force, s: 1 once the EMI was made smaller }.
   EMIs go out when the month turns. S.loan is the older kind from the first versions of the game: interest only, paid back whenever you like. Nobody can take a new one.
   S.credit remembers miss and cut, the months in which an EMI bounced or was made smaller, and done, how many loans were paid back. */
S.bank = k => D.BANKS.find(b => b.k === k) || D.BANKS[0];
S.emi = (p, r, n) => p * r / (1 - Math.pow(1 + r, -n));
S.due = (L, all) => { const i = L.p * L.r; return S.bank(L.k).bond ? i + (all && L.y >= L.n - 1 ? L.p : 0) : Math.min(L.e, L.p + i); };      // all: with the big sum on a bond's last day
S.emis = () => S.loans.reduce((a, L) => a + S.due(L), 0);
S.owed = () => S.loans.reduce((a, L) => a + L.p, S.loan);
S.togo = L => S.bank(L.k).bond ? L.n - L.y : L.p * L.r >= L.e ? 999 : Math.max(1, Math.ceil(-Math.log(1 - L.p * L.r / L.e) / Math.log(1 + L.r) - 1e-4));
S.nextMonth = () => D.MONTHS[(S.mon() + 1) % 12];
/* What the banks think of the city, with every reason. i is the place in D.GRADES. A city on the edge between two letters keeps the one it has. */
S.rating = () => {
  const k = S.book, inc = k.inc || 0, net = (k.net || 0) + (k.loan || 0), owe = S.owed(), now = S.monAbs(), L = [], add = (v, t, fix) => { if (Math.abs(v) >= .5) L.push({ v, t, fix }); };
  if (inc > 0) add(U.clamp(net / inc, -.5, .5) * 40, net >= 0 ? 'Saves ' + U.money(net, 1) + ' a month before EMIs' : 'Loses ' + U.money(-net, 1) + ' a month before EMIs', net < 0 ? 'tax' : null); else add(-20, 'No tax income yet');
  add(20 * U.sat(Math.log10(Math.max(1, S.pop) / 100) / Math.log10(250)), U.num(S.pop) + ' people pay taxes here');
  if (owe > 0) add(-25 * Math.min(1.5, owe / Math.max(1, inc * 12)), 'Owes ' + U.money(owe) + (inc > 0 ? ', as much as it earns in ' + Math.max(1, Math.round(owe / inc)) + ' months' : ''));
  if (S.money < 0) add(-10, 'The treasury is in minus'); else add(8 * U.sat((S.money - owe) / Math.max(1, (k.exp || 0) * 6)), 'Savings in the treasury');
  const fade = M => -M.reduce((a, q) => a + 16 * U.sat(1 - (now - q) / 24), 0), m = S.credit.miss.filter(q => now - q < 24).length; add(fade(S.credit.miss), m + (m > 1 ? ' EMIs' : ' EMI') + ' missed in the last two years'); add(fade(S.credit.cut), 'Had to ask for a smaller EMI');
  add(S.credit.done ? Math.min(12, S.credit.done * 4) : -6, S.credit.done > 1 ? 'Paid back ' + S.credit.done + ' loans' : S.credit.done ? 'Paid back a loan' : 'Has not paid back a loan yet');
  const sum = L.reduce((a, q) => a + q.v, 40); let i = D.GRADES.findIndex(g => sum >= g[1]); if (grade >= 0 && Math.abs(i - grade) === 1 && Math.abs(sum - D.GRADES[Math.min(i, grade)][1]) < 2) i = grade; grade = i; if (S.loans.some(q => q.f)) i = 7;
  return { i, g: D.GRADES[i][0], w: D.GRADES[i][2], sum, L };
};
/* What lender B offers for this many years: { rate, r, n, max }, or why not. EMIs together may take 40% of the income. */
S.offer = (B, yrs, R = S.rating()) => {
  const k = S.book, inc = k.inc || 0, net = (k.net || 0) + (k.loan || 0), now = S.emis() + S.loan * .008, own = S.loans.reduce((a, L) => a + (L.k === B.k ? L.p : 0), 0), rate = Math.round((B.rate + D.GRADES[R.i][3]) * 10) / 10, r = rate / 1200, n = yrs * 12, no = why => ({ why, rate, r, n, max: 0 });
  if (S.best < B.at) return Object.assign(no('At ' + U.num(B.at) + ' people'), { small: 1 }); if (S.loans.some(L => L.f)) return no('No bank lends while one has sent you a notice.'); if (R.i > B.ok) return no('Needs a ' + D.GRADES[B.ok][0] + ' rating. You have ' + R.g + '.');
  if (S.loans.length > 4) return no('Five loans are enough. Pay one back first.'); if (B.save && net <= 0) return no('The city has to save money each month first.');
  const room = Math.min(inc * .4, B.save ? net / 1.2 : 1e12) - now, most = Math.floor(Math.min(B.max - own, B.bond ? Math.min(room / r, net * n * .6) : room / S.emi(1, r, n)) / B.step) * B.step;
  return most >= B.min ? { rate, r, n, max: most } : no(B.max - own < B.min ? 'You owe them as much as they lend.' : B.save ? 'The city saves too little for another EMI.' : 'Your income is too small for another EMI.');
};
/* quote: the offer the player was looking at. The bank keeps its word, even if the rating moved a second ago. */
S.borrow = (k, a, yrs, quote) => {
  const B = S.bank(k), now = S.offer(B, yrs), o = now.max && quote || now; if (S.free || !B.yrs.includes(yrs) || !(a >= B.min && a <= o.max)) return null;
  const L = { k: B.k, a, p: a, r: o.r, e: Math.ceil(B.bond ? a * o.r : S.emi(a, o.r, o.n)), n: o.n, y: 0, x: 0, f: 0, s: 0 }; S.loans.push(L); S.money += a - Math.round(a * D.FEE); ledger(); return L;
};
const settled = L => { S.loans = S.loans.filter(q => q !== L); if (L.y > 5) S.credit.done++; S.note('good', 'Loan paid back', S.bank(L.k).n + ' has closed the file on ' + U.money(L.a) + '.' + (L.y > 5 ? ' Your rating goes up.' : '')); };
/* Pay back early, all or a part. The EMI stays, so the loan ends sooner. */
S.prepay = (L, a) => { a = Math.min(a, L.p, S.money); if (!(a > 0)) return 0; L.p -= a; S.money -= a; if (L.p < 1) settled(L); ledger(); return a; };
/* Ask for a smaller EMI: twice the time and 2% a year more, once per loan. The rating takes it as badly as a missed EMI. */
S.eased = L => { const m = Math.min(120, S.togo(L) * 2), r = L.r + .02 / 12; return { m, r, e: Math.ceil(S.emi(L.p, r, m)) }; };
S.ease = L => { if (L.s || S.bank(L.k).bond) return; const q = S.eased(L); L.r = q.r; L.e = q.e; L.n = L.y + q.m; L.s = 1; L.x = L.f = 0; S.credit.cut.push(S.monAbs()); ledger(); };
function bills() {
  let bounced = false; const now = S.monAbs(), next = S.nextMonth(); for (const k of ['miss', 'cut']) S.credit[k] = S.credit[k].filter(q => now - q < 24);
  for (const L of S.loans.slice()) {
    const B = S.bank(L.k), i = L.p * L.r, due = S.due(L, 1);
    if (S.money >= due || L.f) {
      S.money -= due; L.p += i - due; L.y++; L.x = 0; if (L.f && !--L.f) S.note('good', B.n + ' takes the notice back', 'Six EMIs in a row have arrived. Keep it up and the rating recovers.');
      if (L.p < 1) settled(L); else if (L.y === 1) S.note('info', 'First EMI paid', U.money(due) + ' to ' + B.n + '. The next one goes out on 1 ' + next + '.'); else if (B.bond && L.n - L.y === 3) S.note('info', 'The bond ends in three months', 'Have ' + U.money(L.p) + ' in the treasury by then.', { open: 'bank' });
      continue;
    }
    S.credit.miss.push(now); bounced = true;
    if (B.bond && L.y >= L.n - 1) { Object.assign(L, { k: 'vikas', p: L.p + i, r: L.r + .0025, n: 36, y: 0, x: 0, s: 1 }); L.e = Math.ceil(S.emi(L.p, L.r, 36)); S.note('bad', 'The bond came due', 'The treasury could not cover it. It is now a loan with 36 EMIs of ' + U.money(L.e) + '.', { open: 'bank' }); continue; }
    const fee = Math.max(500, Math.round(due * .02)), had = U.money(Math.max(0, S.money)); L.p += i + fee; L.x++; if (!B.bond && L.p * L.r > L.e * .9) L.e = Math.ceil(S.emi(L.p, L.r, L.n));
    if (L.x < 3) S.note('bad', 'EMI bounced', B.n + ' wanted ' + U.money(due) + ' and the treasury had ' + had + '. Late fee: ' + U.money(fee) + '.', { open: 'bank' });
    else { L.f = 6; S.mod('mood', -4, 6, 'Bank notice on the city office gate'); S.note('bad', 'Notice from ' + B.n, 'Three EMIs missed. For six months it takes its money first, even from an empty treasury.', { open: 'bank' }); }
  }
  return bounced;
}
/* The bank writes in the afternoon when tonight's EMI will not be covered */
function remind() {
  if (!S.loans.length || S.hr() < 13 || sms === S.monAbs()) return; sms = S.monAbs(); const due = S.loans.reduce((a, L) => a + (L.f ? 0 : S.due(L, 1)), 0), left = S.money + (S.book.flow || 0) * (24 - S.hr()) / 24;
  if (left < due) S.note('info', 'SMS from the bank', 'EMI of ' + U.money(due) + ' goes out on 1 ' + S.nextMonth() + '. You will be ' + U.money(due - left) + ' short.', { open: 'bank' });
}

/* ---------- The month turns ---------- */
function month() {
  const bounced = bills(), n = S.book.net || 0; S.lastNet = n;
  S.hist.push({ p: S.pop, m: Math.round(S.money), n: Math.round(n), h: Math.round(S.mood), r: Math.round(S.river), j: Math.round(S.jam * 100) }); if (S.hist.length > 240) S.hist.shift();
  const m = S.mon();
  if (m === 5) { S.sev = .24 + rnd() * .24; S.note('info', 'Monsoon forecast: ' + (S.sev > .4 ? 'heavy' : S.sev > .32 ? 'normal' : 'light'), S.sev > .4 ? 'Low land near the Ganga will flood. Embank it or stay away.' : 'Watch the plots closest to the river.'); }
  if (S.fest) S.note('fest', S.fest.n, S.fest.d);
  if (S.money < 0 && !S.free && !bounced) S.note('bad', 'The treasury is empty', S.owed() ? 'Raise taxes or remove what you do not need' : 'Take a loan or raise taxes', { open: 'budget' });
  S.onMonth && S.onMonth();
}
function maybeEvent() {
  if (S.ev) { if (S.t > S.ev.until) { const o = S.ev.e.o[S.ev.e.o.length - 1]; S.choose(S.ev.e.o.length - 1); S.note('info', 'Decided for you', o.t); } return; }
  if (S.t - S.evLast < 34 || rnd() > .02) return; const m = S.mon();
  const L = D.EVENTS.filter(e => S.pop >= e.at && (!e.m || e.m.includes(m)) && (S.evSeen[e.k] === undefined || S.t - S.evSeen[e.k] > (e.m ? 260 : 900)) && (e.k !== 'cow' || S.cows > 0) && (e.k !== 'dump' || S.jobsI > 60) && (e.k !== 'film' || S.done.ghat > 0));
  if (!L.length) return; const s = L.filter(e => e.m), e = U.pick(s.length && rnd() < .7 ? s : L, Math.floor(rnd() * 997));
  S.ev = { e, until: S.t + 30 }; S.evSeen[e.k] = S.t; S.evLast = S.t;
}
S.choose = i => { const e = S.ev && S.ev.e; if (!e) return; const o = e.o[i]; S.pay(o.c); o.f(S); S.ev = null; S.evLast = S.t; };
S.startLost = () => { S.lost = { until: S.t + 24, seed: Math.floor(rnd() * 1e6) }; };
S.found = () => { S.lost = null; S.mod('mood', 3, 6, 'Chintu came home'); if (!S.free) S.money += 50000; S.note('good', 'Chintu is home', 'His mother sent \u20b950,000 worth of laddoos to the office. The staff ate them.'); };

/* ---------- Goals, ranks and what people say ---------- */
S.goal = () => D.GOALS[S.gi] || null;
function goals() {
  const g = S.goal(); if (g && !S.free) { const v = g.v(S); if (v >= g.g && (!g.from || S.pop >= g.from)) { S.gi++; S.money += g.r; S.note('goal', g.t, U.money(g.r) + ' added to the treasury'); } }
  const r = D.RANKS.reduce((a, q, i) => S.best >= q[0] ? i : a, 0); if (r > S.rank) { S.rank = r; if (S.pop > 0) S.note('rank', S.name + ' is now a ' + D.RANKS[r][1], S.unlocks(D.RANKS[r - 1][0], D.RANKS[r][0])); }
  if (!S.done.dolphin && S.river >= 75 && S.pop > 500) { S.done.dolphin = 1; S.note('dolphin', 'The dolphins are back', 'The Ganga is clean enough for them again.'); }
}
S.unlocks = (a, b) => { const L = B.concat(Object.values(D.TOOLS)).filter(d => d.at > a && d.at <= b).map(d => d.n); return L.length ? 'New: ' + L.slice(0, 4).join(', ') + (L.length > 4 ? ' and more' : '') : 'More people, more stories.'; };
const PK = { water: 'water', power: 'power', jam: 'jam', safai: 'safai', health: 'health', school: 'school', safety: 'safety', fire: 'fire', air: 'air', jobs: 'jobs', tax: 'tax', flood: 'flood', river: 'river', shops: 'shops', staff: 'staff' };
const FIX = { water: 'tanki', power: 'sub', safai: 'safai', health: 'clinic', school: 'school', safety: 'chowki', fire: 'fire', air: 'trees', jobs: 'zI', flood: 'bund', river: 'etp', shops: 'zR', staff: 'zR', jam: 'traffic', tax: 'tax', loan: 'bank' };
function people() {
  const P = probAcc, X = probEx; probAcc = {}; probEx = {}; S.prob = P; S.probB = X;
  if (S.pop < 20) return;
  const L = []; let tot = 0; for (const k in P) if (PK[k] && P[k] > S.pop * 1.2) { const rec = S.feed.slice(0, 3).some(f => f.k === k) ? .12 : 1; L.push([k, P[k] * rec]); tot += P[k] * rec; }
  const m = S.mon(), calm = []; if (S.fest && D.MSG[S.fest.k]) calm.push(S.fest.k, S.fest.k); if (S.rain > .3) calm.push('rain'); if (S.temp > 39) calm.push('heat'); if (S.fog > .5) calm.push('fog'); if (S.mood > 60) calm.push('good'); if (S.river > 72) calm.push('clean'); if (S.loans.some(L => L.x || L.f)) calm.push('loan', 'loan', 'loan');
  const bad = tot / Math.max(1, S.pop); let k = '', b = -1;
  if (L.length && rnd() < U.clamp(bad / 14, .2, .82)) { let r = rnd() * tot; for (const [q, v] of L) { r -= v; if (r <= 0) { k = q; break; } } b = X[k]; }
  else if (calm.length) { k = U.pick(calm, Math.floor(rnd() * 99)); for (let i = 0; i < 60 && b < 0; i++) { const c = Math.floor(rnd() * W.nb); if (W.bt[c] === 1 && W.bo[c] > 1 && W.bs[c] === 1) b = c; } }
  if (!k || b < 0 || b === undefined || !W.bt[b]) return;
  if (k === 'jam' && S.jamAt >= 0 && W.rail[S.jamAt] && !W.xing[S.jamAt]) k = 'phatak';
  const M = D.MSG[k], who = W.bt[b] === 1 ? S.person(b, Math.floor(rnd() * Math.max(1, W.bo[b]))) : null; let x = U.pick(M, Math.floor(rnd() * 997));
  if (S.feed.slice(0, 8).some(f => f.x === x)) x = M.find(q => !S.feed.slice(0, 8).some(f => f.x === q)); if (!x) return;
  const tx = W.bx[b], tz = W.bz[b];
  S.feed.unshift({ k, x, who: who ? who.name : U.pick(['Guddu General Store', 'Pinki Tailors', 'New Bharat Works', 'Chaurasia Pan Shop', 'Lucky Footwear'], W.bd[b]), at: W.addr(tz * N + tx), p: tz * N + tx, t: S.t, fix: k === 'phatak' ? 'rob' : FIX[k] || null, i: ++S.msgN }); if (S.feed.length > 40) S.feed.pop();
  S.unread = (S.unread || 0) + 1;
}
S.msgN = 0;

/* ---------- Every person is somebody ---------- */
S.person = (b, k) => {
  const base = U.h2(W.bx[b] * 131 + W.bz[b], W.bd[b]), fam = Math.floor(k / 5), r = k % 5, hf = U.hash(base + fam * 7919), h = U.hash(base ^ Math.imul(k + 1, 2654435761));
  let g = hf % 100, gi = 0; for (; gi < 3; gi++) { if (g < D.NAMES[gi].p) break; g -= D.NAMES[gi].p; } const NM = D.NAMES[gi];
  const fem = r === 1 ? 1 : r === 0 ? 0 : h >>> 3 & 1, ad = 26 + (hf >>> 8) % 28; let age = r === 0 ? ad : r === 1 ? Math.max(22, ad - 3 + h % 5) : r === 4 ? 61 + h % 24 : ad > 42 ? 14 + h % 13 : 3 + h % 14;
  const works = r === 0 || (r === 1 && (h >>> 5) % 2) || (r === 2 && age >= 18) || (r === 3 && age >= 21 && h & 64);
  const p = { b, k, fem, age, name: U.pick(fem ? NM.f : NM.m, h >>> 7) + ' ' + (gi === 2 && !(hf & 3) ? (fem ? 'Kaur' : 'Singh') : U.pick(NM.s, hf >>> 5)), first: U.pick(fem ? NM.f : NM.m, h >>> 7), home: b, work: -1, min: 0, seed: h };
  if (works) {
    let j = 0; for (let i = 0; i < k; i++) { const q = i % 5; if (q === 0) j++; else if (q === 1) { if ((U.hash(base ^ Math.imul(i + 1, 2654435761)) >>> 5) % 2) j++; } else if (q === 2 && 26 + (U.hash(base + Math.floor(i / 5) * 7919) >>> 8) % 28 > 42 && 14 + U.hash(base ^ Math.imul(i + 1, 2654435761)) % 13 >= 18) j++; }
    const o = S.hod[b]; if (o) for (let i = 0; i < o.length; i += 3) { if (j < o[i + 1]) { p.work = o[i]; p.min = Math.max(1, Math.round(o[i + 2] / 8)); p.d = o[i + 2]; break; } j -= o[i + 1]; }
    if (p.work >= 0 && W.bt[p.work]) { const d = B[W.bt[p.work]], L = W.bt[p.work] === 2 ? (W.bl[p.work] > 2 ? D.JOBS.shopHi : D.JOBS.shop) : W.bt[p.work] === 3 ? D.JOBS.work : d.svc ? D.JOBS[d.svc] : d.mw ? D.JOBS.power : d.bus ? D.JOBS.bus : d.k === 'station' ? D.JOBS.station : d.k === 'gol' ? D.JOBS.shop : D.JOBS.other; p.job = U.pick(L, h >>> 4); }
    else { p.job = 'Looking for work'; p.none = 1; }
  } else p.job = age < 5 ? 'Toddler' : age < 18 ? 'Student, class ' + U.clamp(age - 5, 1, 12) : age < 24 ? 'College student' : r === 4 ? U.pick(['Retired railway clerk', 'Retired teacher', 'Retired mill worker', 'Grandparent in charge', 'Retired postmaster'], h >>> 5) : 'Runs the home';
  if (works && age < 18) p.age = 19; p.trait = U.pick(D.TRAITS, h >>> 9);
  return p;
};
S.thought = p => {
  const b = p.b; if (W.bs[b] !== 1) return 'Packing up.'; let w = null; for (const q of S.parts(b)) if (!w || q.v < w.v) w = q;
  if (p.none) return U.pick(D.MSG.jobs, p.seed); if (w && w.v < -6 && D.MSG[w.k]) return U.pick(D.MSG[w.k], p.seed >>> 3); return U.pick(D.MSG.good, p.seed >>> 3);
};

/* ---------- Log, for the timelapse ---------- */
const mo = () => Math.min(255, Math.floor(S.t / 24));
S.logB = b => { if (S.log.length < 240000) S.log.push(mo(), W.bt[b], W.bx[b], W.bz[b], W.bw[b] | W.bh[b] << 4, W.bl[b] | W.br[b] << 4); };
S.logDel = b => { if (S.log.length < 240000) S.log.push(mo(), 0, W.bx[b], W.bz[b], 0, 0); };
S.logFly = t => { if (S.log.length < 240000) S.log.push(mo(), 220 + W.lev[t], t % N, t / N | 0, W.met[t], 0); };
S.logRoad = (t, c) => { if (S.log.length < 240000) S.log.push(mo(), 200 + c, t % N, t / N | 0, W.met[t], 0); };

/* ---------- The tick ---------- */
S.tick = () => {
  const m0 = S.mon(); S.t += D.TICK; tickN++;
  env();
  if (tickN % 3 === 0) networks();
  const r = tickN % 12;
  if (r < 6) service(r); else if (r === 6) power(); else if (r === 7) demand(); else if (r === 8) ledger(); else if (r === 9) goals(); else if (r === 10) { S.mods = S.mods.filter(m => m.u > S.t); if (S.lost && S.t > S.lost.until) { S.lost = null; S.note('good', 'Chintu is home', 'A chaiwala brought him back, full of samosas.'); } if (S.pop > 0 || S.free) maybeEvent(); remind(); }
  if (tickN % 30 === 11) airAndValue();
  if (tickN % 24 === 3) people();
  grow();
  const n = Math.ceil(W.nb / 12); for (let i = 0; i < n && W.nb; i++) { cur = (cur + 1) % W.nb; if (W.bt[cur]) turn(cur); }
  if (newAcc || W.accRev !== W.rev.road + W.rev.b) { newAcc = 0; W.reaccess(); }
  if (!S.free) S.money += (S.book.flow || 0) / 240;
  S.river += (S.riverT - S.river) * .0011;
  if (S.mon() !== m0) month();
};
/* Bring every number up to date at once (after loading or generating) */
S.settle = n => {
  networks(); costs(); demand(); for (let i = 0; i < (n || 2); i++) { for (let s = 0; s < 6; s++) service(s); power(); S.fullPass(2); airAndValue(); ledger(); demand(); candidates(); }
  S.river = U.lerp(S.river, S.riverT, .0); env(); goalsQuiet();
};
const goalsQuiet = () => { S.rank = D.RANKS.reduce((a, q, i) => S.best >= q[0] ? i : a, 0); };
S.refresh = () => { networks(); candidates(); };

/* ---------- Saving ---------- */
const KEEP = S.KEEP = ['mode', 'name', 't', 'money', 'loan', 'loans', 'credit', 'free', 'tax', 'mood', 'river', 'sev', 'rain', 'rainT', 'rainLeft', 'done', 'gi', 'mods', 'hist', 'evLast', 'evSeen', 'rank', 'lastNet', 'whistle', 'best', 'seed', 'lost', 'won', 'feed', 'rules', 'fund', 'ride'];
/* Goals and mohalla rules are kept by name as well as by number, so adding, moving or removing some in data.js puts nobody on the wrong one.
   A city that never went to a bank saves as it did before there were banks, so an app that was not updated yet still opens it. */
S.save = () => { const o = { v: 1 }; for (const k of KEEP) o[k] = S[k]; if (!S.loans.length && !S.credit.miss.length && !S.credit.cut.length && !S.credit.done) { delete o.loans; delete o.credit; } o.goals = D.GOALS.slice(0, S.gi).map(g => g.k); o.ruleK = D.RULES.map(r => r.k); o.log = U.b64(Uint8Array.from(S.log)); return o; };
S.restore = o => {
  S.reset(o); const fresh = S.rules;
  for (const k of KEEP) if (o[k] !== undefined) S[k] = k === 'done' || k === 'tax' || k === 'fund' ? Object.assign(S[k], o[k]) : o[k];
  const num = (v, a, b) => U.clamp(Number(v) || 0, a, b), C = S.credit && typeof S.credit === 'object' ? S.credit : {};      // a city can come from a stranger, so every number is checked
  S.loans = (Array.isArray(S.loans) ? S.loans : []).filter(L => L && L.p > 0 && L.e > 0).slice(0, 9).map(L => ({ k: S.bank(L.k).k, a: num(L.a, 1, 1e9), p: num(L.p, 1, 1e9), r: num(L.r, 1e-4, .1), e: num(L.e, 1, 1e9), n: num(L.n, 1, 600) | 0, y: num(L.y, 0, 9999) | 0, x: num(L.x, 0, 2) | 0, f: num(L.f, 0, 6) | 0, s: L.s ? 1 : 0 }));
  const list = M => (Array.isArray(M) ? M : []).slice(-60).map(m => num(m, 0, 1e6) | 0); S.credit = { miss: list(C.miss), cut: list(C.cut), done: num(C.done, 0, 999) | 0 };
  if (o.goals) S.gi = o.goals.reduce((a, k) => Math.max(a, D.GOALS.findIndex(g => g.k === k) + 1), 0);
  S.rules = fresh.map((_, l) => (o.ruleK || []).reduce((a, k, i) => (o.rules || [])[l] >> i & 1 && RB[k] !== undefined ? a | 1 << RB[k] : a, 0));
  S.log = o.log ? Array.from(U.unb64(o.log)) : []; S.msgN = 0; S.feed.forEach(f => { S.msgN = Math.max(S.msgN, f.i || 0); });
};
})();
