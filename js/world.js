'use strict';
/* Nagar: the land and everything standing on it. No drawing and no simulation here. */
(function () {
const G = globalThis.G, { U, D } = G, N = D.N, T = N * N, N1 = N + 1, DX = D.DX, DZ = D.DZ;
const W = G.W = { N, T };
const u8 = () => new Uint8Array(T);

W.HC = new Float32Array(N1 * N1);      // ground height at plot corners
W.SD = new Float32Array(N1 * N1);      // distance to the river's waterline (negative = in the river)
W.kind = u8();                         // 0 land, 1 river, 2 river bank, 3 lake
W.road = u8(); W.rm = u8();            // road class, and which sides it links to (bit per direction)
W.rail = u8(); W.lm = u8();            // railway and its links
W.met = u8(); W.mm = u8();             // metro: 1 track, 2 station, and links
W.zone = u8(); W.tree = u8(); W.junc = u8(); W.wall = u8(); W.xing = u8(); W.stop = u8();
W.loc = u8();
W.bid = new Uint16Array(T);            // building on this plot, id + 1

const MB = W.MB = 9000;
W.nb = 0; W.free = [];
W.bt = new Uint8Array(MB); W.bx = new Uint8Array(MB); W.bz = new Uint8Array(MB); W.bw = new Uint8Array(MB); W.bh = new Uint8Array(MB);
W.bl = new Uint8Array(MB); W.bs = new Uint8Array(MB); W.br = new Uint8Array(MB); W.bd = new Uint16Array(MB);
W.bp = new Float32Array(MB); W.ba = new Int16Array(MB); W.bo = new Uint16Array(MB); W.bc = new Uint16Array(MB); W.bm = new Float32Array(MB);
W.bon = new Uint8Array(MB); W.bwet = new Uint8Array(MB); W.be = new Uint16Array(MB); W.bq = new Uint16Array(MB); W.bg = new Float32Array(MB);
/* bs: 0 building, 1 open, 2 abandoned, 3 on fire, 4 burnt.  bg: general gauge (customers, load, output) */

W.accHead = new Int16Array(T); W.accNext = new Int16Array(MB);
W.dirty = new Uint8Array(64).fill(1);  // 16x16 plot chunks that need new geometry
W.rev = { road: 1, zone: 1, b: 1, metro: 1 };
W.locN = []; W.map = null;
W.LAKE = .2;

const at = W.at = (x, z) => z * N + x;
const inside = W.inside = (x, z) => x >= 0 && z >= 0 && x < N && z < N;
W.step = [-N, 1, N, -1];
W.nbr = (t, d) => { const x = (t % N) + DX[d], z = ((t / N) | 0) + DZ[d]; return x >= 0 && z >= 0 && x < N && z < N ? z * N + x : -1; };

W.touch = (x, z, r = 1) => {
  for (let cz = Math.max(0, (z - r) >> 4); cz <= Math.min(7, (z + r) >> 4); cz++)
    for (let cx = Math.max(0, (x - r) >> 4); cx <= Math.min(7, (x + r) >> 4); cx++) W.dirty[cz * 8 + cx] = 1;
};
W.touchT = (t, r) => W.touch(t % N, (t / N) | 0, r);

/* Ground height anywhere, blended between corners */
W.H = (x, z) => {
  x = U.clamp(x, 0, N - .001); z = U.clamp(z, 0, N - .001);
  const i = x | 0, j = z | 0, fx = x - i, fz = z - j, k = j * N1 + i, H = W.HC;
  return (H[k] * (1 - fx) + H[k + 1] * fx) * (1 - fz) + (H[k + N1] * (1 - fx) + H[k + N1 + 1] * fx) * fz;
};

/* ---------- Lines on the grid: straight, then 45 degrees ---------- */
W.line = (x0, z0, x1, z1, free) => {
  const out = [], sx = Math.sign(x1 - x0), sz = Math.sign(z1 - z0);
  let ax = Math.abs(x1 - x0), az = Math.abs(z1 - z0), x = x0, z = z0;
  if (free) {                       // tidy up a finger drag
    const M = Math.max(ax, az), m = Math.min(ax, az);
    if (m <= Math.max(1, M * .3)) { if (ax > az) az = 0; else ax = 0; }
    else if (M - m <= Math.max(1, M * .3)) { const a = Math.round((M + m) / 2); ax = az = a; }
  }
  const put = () => { if (inside(x, z)) out.push(at(x, z)); };
  put();
  let s = Math.abs(ax - az); const diag = Math.min(ax, az), xMajor = ax > az;
  while (s-- > 0) { if (xMajor) x += sx; else z += sz; put(); }
  for (let i = 0; i < diag; i++) { if (xMajor || ax === az) { x += sx; put(); z += sz; put(); } else { z += sz; put(); x += sx; put(); } }
  return out;
};
const linkM = (m, a, b) => {
  const d = b - a, k = d === 1 ? 1 : d === -1 ? 3 : d === N ? 2 : 0;
  m[a] |= 1 << k; m[b] |= 1 << (k ^ 2);
};
W.deg = m => (m & 1) + (m >> 1 & 1) + (m >> 2 & 1) + (m >> 3 & 1);

/* ---------- Making the land ---------- */
let riv = [];
const spline = P => {
  const o = [];
  for (let i = 1; i + 2 < P.length; i++) for (let k = 0; k < 10; k++) {
    const t = k / 10, t2 = t * t, t3 = t2 * t, a = P[i - 1], b = P[i], c = P[i + 1], d = P[i + 2];
    o.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)));
  }
  return o;
};
W.riverSD = (x, z) => {
  let best = 1e9, bi = 0;
  for (let i = 0; i + 1 < riv.length; i++) {
    const a = riv[i], b = riv[i + 1], dx = b[0] - a[0], dz = b[1] - a[1];
    const t = U.sat(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)), px = a[0] + dx * t - x, pz = a[1] + dz * t - z, d = px * px + pz * pz;
    if (d < best) { best = d; bi = i + t; }
  }
  return Math.sqrt(best) - W.map.half * (1 + .16 * Math.sin(bi * .33) + .07 * Math.sin(bi * .9 + 2));
};
const lakeSD = (x, z) => {
  const L = W.map.lake; if (!L) return 99;
  const r = 1, qx = Math.abs(x - L.x) - L.w + r, qz = Math.abs(z - L.z) - L.h + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r;
};
const heightOf = sd => sd >= 1.2 ? .32 * U.smooth(2, 16, sd) : sd >= 0 ? U.lerp(-.25, 0, U.smooth(0, 1.2, sd)) : -.25 - .6 * U.smooth(0, 3.5, -sd);
W.wet = t => W.kind[t] === 1 || W.kind[t] === 2;

W.clearAll = () => {
  for (const k of ['kind', 'road', 'rm', 'rail', 'lm', 'met', 'mm', 'zone', 'tree', 'junc', 'wall', 'xing', 'stop', 'loc', 'bid']) W[k].fill(0);
  W.bt.fill(0); W.bs.fill(0); W.nb = 0; W.free = []; W.stack = []; W.dirty.fill(1);
  for (const k in W.rev) W.rev[k]++;
};

W.makeMap = (map) => {
  W.clearAll(); W.map = map; riv = spline(map.river); W.riv = riv;
  for (let j = 0; j < N1; j++) for (let i = 0; i < N1; i++) {
    const sd = W.riverSD(i, j), l = lakeSD(i, j), k = j * N1 + i;
    let h = heightOf(sd);
    if (l < .5) h = l <= 0 ? W.LAKE - .06 - .3 * U.smooth(0, 1.4, -l) : U.lerp(W.LAKE - .06, h, U.smooth(0, .5, l));
    W.SD[k] = sd; W.HC[k] = h;
  }
  const seed = map.seed || 7;
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const t = at(x, z), k = z * N1 + x, S = W.SD, m = Math.min(S[k], S[k + 1], S[k + N1], S[k + N1 + 1]), c = (S[k] + S[k + 1] + S[k + N1] + S[k + N1 + 1]) / 4;
    if (lakeSD(x + .5, z + .5) < .55) W.kind[t] = 3;
    else if (c <= 0) W.kind[t] = 1;
    else if (m < 1.2) W.kind[t] = 2;
    let bd = 1e9;
    for (let i = 0; i < map.loc.length; i++) { const L = map.loc[i], d = (L[1] - x) ** 2 + (L[2] - z) ** 2; if (d < bd) { bd = d; W.loc[t] = i; } }
    if (!W.kind[t]) {
      const n = U.noise(x * .13, z * .13, seed) * .65 + U.noise(x * .37, z * .37, seed + 91) * .35;
      const f = map.forest, wood = f ? Math.hypot(x - f[0], z - f[1]) < f[2] + 2 * U.noise(x * .4, z * .4, 5) : false;
      if (wood) W.tree[t] = 2 + (U.h2(x, z) & 1);
      else if (n > .6 && U.h01(x + 5, z) < .55) W.tree[t] = 1 + (U.h2(x, z + 9) % 2);
      else if (U.h01(x, z + 77) < .045) W.tree[t] = 1;
    }
  }
  W.locN = map.loc.map(l => l[0]);
  const lay = (arr, mask, line, v) => { for (let i = 0; i + 1 < line.length; i++) { const P = W.line(line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]); for (let k = 0; k < P.length; k++) { arr[P[k]] = Math.max(arr[P[k]], v); W.tree[P[k]] = 0; if (k) linkM(mask, P[k - 1], P[k]); } } };
  W.lines = [];
  for (const r of map.rail) { lay(W.rail, W.lm, r, 1); let L = []; for (let i = 0; i + 1 < r.length; i++) { const P = W.line(r[i][0], r[i][1], r[i + 1][0], r[i + 1][1]); L = L.concat(i ? P.slice(1) : P); } W.lines.push(L); }
  for (const r of map.road) lay(W.road, W.rm, r, 3);
  W.hwy = 0; for (let t = 0; t < T; t++) if (W.road[t]) W.hwy += 220 * (W.wet(t) ? 4 : 1);
  if (map.station) W.addB(D.T.station, map.station[0], map.station[1], 8, 5, 0, 1, 11, 1);
  W.reaccess();
};

/* A different land every time: river angle, rail, highway and names from a seed */
W.randomMap = seed => {
  const r = U.rng(seed), side = r() < .5 ? 0 : 1, river = [], base = 22 + r() * 16, sl = .12 + r() * .42, wob = 5 + r() * 8, ph = r() * 6;
  for (let x = -70; x <= 200; x += 18) { let z = base + sl * (x - 20) + Math.sin(x * .035 + ph) * wob; river.push(side ? [127 - x, z] : [x, z]); }
  if (side) river.reverse();
  const zr = 84 + Math.floor(r() * 12), zg = zr - 6, a = 24 + Math.floor(r() * 12), b = 86 + Math.floor(r() * 10), up = 8 + Math.floor(r() * 6);
  const mx = x => side ? 127 - x : x, fx = L => L.map(p => [mx(p[0]), p[1]]);
  const names = D.LOCPOOL.slice(), loc = [];
  while (names.length) loc.push([names.splice(Math.floor(r() * names.length), 1)[0], Math.floor(8 + r() * 112), Math.floor(8 + r() * 112)]);
  const sx = 52 + Math.floor(r() * 12);
  return { seed, river, half: 4.6 + r() * 2.2, lake: r() < .75 ? { x: 24 + Math.floor(r() * 74), z: Math.min(118, zr + 14 + Math.floor(r() * 12)), w: 3 + r() * 3, h: 2 + r() * 1.6 } : null,
    rail: [fx([[0, zr], [127, zr]])], road: [fx([[0, zg - up], [a, zg - up], [a + up, zg], [b, zg], [b + up, zg - up], [127, zg - up]])],
    station: [side ? 127 - sx - 7 : sx, zg + 1], forest: [mx(12 + Math.floor(r() * 20)), zr + 16, 5], loc };
};

/* ---------- Buildings ---------- */
W.addB = (type, x, z, w, h, rot, lvl, seed, state) => {
  const b = W.free.length ? W.free.pop() : W.nb < MB ? W.nb++ : -1;
  if (b < 0) return -1;
  W.bt[b] = type; W.bx[b] = x; W.bz[b] = z; W.bw[b] = w; W.bh[b] = h; W.br[b] = rot; W.bl[b] = lvl; W.bd[b] = seed & 65535; W.bs[b] = state;
  W.bp[b] = state ? 1 : 0; W.bo[b] = 0; W.bm[b] = 60; W.be[b] = 0; W.bq[b] = 0; W.bg[b] = 0; W.bon[b] = 1; W.bwet[b] = 0; W.ba[b] = -1;
  W.bc[b] = type < 4 ? D.CAP[type][lvl] : D.B[type].jobs;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const t = at(x + i, z + j); W.bid[t] = b + 1; W.tree[t] = 0; }
  W.access(b); W.touch(x + (w >> 1), z + (h >> 1), Math.max(w, h)); W.rev.b++;
  return b;
};
W.delB = b => {
  const x = W.bx[b], z = W.bz[b], w = W.bw[b], h = W.bh[b];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) W.bid[at(x + i, z + j)] = 0;
  W.bt[b] = 0; W.bs[b] = 0; W.free.push(b); W.touch(x + (w >> 1), z + (h >> 1), Math.max(w, h)); W.rev.b++;
};
W.snapB = b => ['bt', 'bx', 'bz', 'bw', 'bh', 'br', 'bl', 'bd', 'bs', 'bp', 'bo', 'bm'].map(k => W[k][b]);
W.putB = a => { const b = W.addB(a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7], a[8]); if (b >= 0) { W.bp[b] = a[9]; W.bo[b] = a[10]; W.bm[b] = a[11]; } return b; };

/* The road plot a building opens onto. Zoned buildings may sit one row behind the front. */
W.access = b => {
  const x = W.bx[b], z = W.bz[b], w = W.bw[b], h = W.bh[b], R = W.road, type = W.bt[b];
  let best = -1, bc = -1, bd = 2;
  const look = (i, j, d, far) => {
    if (!inside(i, j)) return; const t = at(i, j);
    if (!R[t] || W.wet(t)) return;
    const s = R[t] * 10 - far * 25 + (d === W.br[b] ? 1 : 0) - Math.abs((d & 1) ? j - (z + (h - 1) / 2) : i - (x + (w - 1) / 2)) * .5;
    if (s > bc) { bc = s; best = t; bd = d; }
  };
  const fars = type < 4 ? 2 : 1; bc = -99;
  for (let f = 0; f < fars; f++) {
    for (let i = 0; i < w; i++) { look(x + i, z - 1 - f, 0, f); look(x + i, z + h + f, 2, f); }
    for (let j = 0; j < h; j++) { look(x + w + f, z + j, 1, f); look(x - 1 - f, z + j, 3, f); }
    if (best >= 0) break;
  }
  W.ba[b] = best;
  if (type < 4 && best >= 0 && W.br[b] !== bd && (w === h || ((bd ^ W.br[b]) & 1) === 0)) { W.br[b] = bd; W.touch(x, z, 1); }
};
W.reaccess = () => {
  W.accHead.fill(-1);
  for (let b = 0; b < W.nb; b++) if (W.bt[b]) { W.access(b); const a = W.ba[b]; if (a >= 0) { W.accNext[b] = W.accHead[a]; W.accHead[a] = b; } }
  W.accRev = W.rev.road + W.rev.b;
};
W.roadNear = (t, r) => {            // nearest road within r plots, straight lines only
  const x = t % N, z = (t / N) | 0;
  for (let f = 1; f <= r; f++) for (let d = 0; d < 4; d++) { const i = x + DX[d] * f, j = z + DZ[d] * f; if (inside(i, j) && W.road[at(i, j)] && !W.wet(at(i, j))) return at(i, j); }
  return -1;
};

const freePlot = t => !W.kind[t] && !W.road[t] && !W.rail[t] && !W.bid[t] && !(W.met[t]);
/* Best way to fit building type `id` around plot (x,z): turns it to face a road */
W.fit = (id, x, z) => {
  const d = D.B[id]; let best = null, why = '';
  for (const r of [2, 1, 3, 0]) {
    const w = r & 1 ? d.h : d.w, h = r & 1 ? d.w : d.h, x0 = U.clamp(x - ((w - 1) >> 1), 0, N - w), z0 = U.clamp(z - ((h - 1) >> 1), 0, N - h);
    let ok = 1, sc = 0, e = '';
    for (let j = 0; j < h && ok; j++) for (let i = 0; i < w; i++) { const t = at(x0 + i, z0 + j); if (!freePlot(t)) { ok = 0; e = W.kind[t] ? 'That is water or river bank' : 'Something is already there'; break; } }
    let touch = 0, front = 0;
    for (let i = 0; i < w; i++) for (const [zz, dd] of [[z0 - 1, 0], [z0 + h, 2]]) if (inside(x0 + i, zz) && W.road[at(x0 + i, zz)] && !W.wet(at(x0 + i, zz))) { touch = 1; if (dd === r) front = Math.max(front, W.road[at(x0 + i, zz)]); }
    for (let j = 0; j < h; j++) for (const [xx, dd] of [[x0 - 1, 3], [x0 + w, 1]]) if (inside(xx, z0 + j) && W.road[at(xx, z0 + j)] && !W.wet(at(xx, z0 + j))) { touch = 1; if (dd === r) front = Math.max(front, W.road[at(xx, z0 + j)]); }
    const needRoad = !(d.val && !d.jobs && !d.com) || d.svc;
    if (ok && needRoad && !touch) { ok = 0; e = 'It needs a road right next to it'; }
    if (ok && d.near === 'river') { let near = 0; for (let j = -3; j < h + 3; j++) for (let i = -3; i < w + 3; i++) if (inside(x0 + i, z0 + j) && W.kind[at(x0 + i, z0 + j)] === 1) near = 1; if (!near) { ok = 0; e = 'It must stand within 3 plots of the river'; } }
    if (ok && d.uniq && W.has(id)) { ok = 0; e = 'You already have one. Only one per city.'; }
    sc = ok * 100 + front * 10 + touch * 5;
    if (!best || sc > best.sc) best = { x: x0, z: z0, w, h, r, ok, sc, why: e };
  }
  return best;
};
W.has = id => { for (let b = 0; b < W.nb; b++) if (W.bt[b] === id) return true; return false; };

/* ---------- Changing the land, with undo ---------- */
const LAY = ['road', 'rm', 'met', 'mm', 'zone', 'tree', 'junc', 'wall', 'xing', 'stop'];
let act = null;
W.stack = [];
W.begin = () => { act = { t: new Map(), add: [], rem: [], cost: 0 }; };
const rec = t => { if (act && !act.t.has(t)) act.t.set(t, LAY.map(k => W[k][t])); };
W.commit = (cost, keep) => { const a = act; act = null; if (!a) return null; a.cost = cost; if (keep !== false && (a.t.size || a.add.length || a.rem.length)) { W.stack.push(a); if (W.stack.length > 40) W.stack.shift(); } return a; };
W.undo = () => {
  const a = W.stack.pop(); if (!a) return null;
  for (const [type, x, z] of a.add) { const b = W.bid[at(x, z)] - 1; if (b >= 0 && W.bt[b] === type && W.bx[b] === x && W.bz[b] === z) W.delB(b); }
  for (const [t, v] of a.t) { LAY.forEach((k, i) => { W[k][t] = v[i]; }); if (W.bid[t]) { if (W.road[t] || W.met[t]) W.delB(W.bid[t] - 1); else W.tree[t] = 0; } W.touchT(t, 2); }
  for (const s of a.rem) { let clash = 0; for (let j = 0; j < s[4]; j++) for (let i = 0; i < s[3]; i++) { const t = at(s[1] + i, s[2] + j); if (W.bid[t]) clash = W.bid[t]; } if (!clash) W.putB(s); }
  W.rev.road++; W.rev.zone++; W.rev.metro++; W.reaccess();
  return a;
};
const wipeB = b => { if (act) act.rem.push(W.snapB(b)); W.delB(b); };

/* Plan a road along a path: price, what must go, and why it can't be built */
W.planRoad = (P, cls) => {
  const d = D.ROAD[cls], out = { P, cost: 0, demo: [], err: '', bridge: 0 }, price = [0, 2500, 6000, 18000][cls], seen = new Set();
  if (P.length < 1) { out.err = 'Drag to draw'; return out; }
  for (let i = 0; i < P.length; i++) {
    const t = P[i], b = W.bid[t] - 1, wet = W.wet(t);
    if (W.kind[t] === 3) { out.err = 'The lake is in the way'; return out; }
    if (W.met[t] === 2 && !W.road[t]) { out.err = 'A metro station is in the way'; return out; }
    if (W.rail[t]) {
      const m = W.lm[t], di = i ? P[i] - P[i - 1] : 0, dn = i + 1 < P.length ? P[i + 1] - P[i] : 0;
      const straight = di && di === dn, ns = Math.abs(di) === N;
      if (!straight || !((m === 5 && !ns) || (m === 10 && ns))) { out.err = 'Cross the tracks straight on'; return out; }
    }
    if (wet) { if (cls < 2) { out.err = 'A gali cannot bridge the river'; return out; } out.bridge++; }
    if (b >= 0 && !seen.has(b)) {
      if (W.bt[b] >= 4) { out.err = D.B[W.bt[b]].n + ' is in the way'; return out; }
      seen.add(b); out.demo.push(b); out.cost += 12000 * W.bl[b] * W.bl[b] * W.bw[b];
    }
    if (W.road[t] < cls) out.cost += (price - [0, 2500, 6000, 18000][W.road[t]] * .5) * (wet ? 8 : 1);
  }
  out.cost = Math.round(out.cost);
  return out;
};
W.buildRoad = (plan, cls) => {
  const P = plan.P; let fresh = 0;
  for (const b of plan.demo) if (W.bt[b]) wipeB(b);
  for (let i = 0; i < P.length; i++) {
    const t = P[i]; rec(t);
    if (!W.road[t]) { fresh++; W.zone[t] = 0; W.tree[t] = 0; }
    W.road[t] = Math.max(W.road[t], cls);
    if (i) { rec(P[i - 1]); linkM(W.rm, P[i - 1], t); }
    W.touchT(t, 2);
  }
  for (const e of new Set([P[0], P[P.length - 1]])) for (let d = 0; d < 4; d++) {      // ends join whatever they reach
    const n = W.nbr(e, d); if (n < 0 || !W.road[n] || W.rail[n] || W.rail[e]) continue;
    if (W.wet(n) !== W.wet(e) && P.length > 1) continue;
    rec(n); linkM(W.rm, e, n); W.touchT(n, 2);
  }
  W.rev.road++; W.reaccess();
  return fresh;
};
const cutRoad = t => {
  rec(t); W.road[t] = 0; W.junc[t] = 0; W.xing[t] = 0; W.stop[t] = 0;
  for (let d = 0; d < 4; d++) if (W.rm[t] >> d & 1) { const n = W.nbr(t, d); if (n >= 0) { rec(n); W.rm[n] &= ~(1 << (d ^ 2)); if (W.deg(W.rm[n]) < 3) W.junc[n] = 0; W.touchT(n, 1); } }
  W.rm[t] = 0; W.rev.road++;
};
W.planMetro = P => {
  const o = { P, cost: 0, err: '', demo: [] };
  for (const t of P) {
    if (W.kind[t] === 3) { o.err = 'Not over the lake'; return o; }
    if (W.bid[t]) { o.err = 'Follow a road, a building is in the way'; return o; }
    if (!W.met[t]) o.cost += 110000 * (W.wet(t) ? 2.5 : 1);
  }
  return o;
};
W.buildMetro = P => {
  P.forEach((t, i) => { rec(t); if (!W.met[t]) W.met[t] = 1; W.tree[t] = 0; if (i) { rec(P[i - 1]); linkM(W.mm, P[i - 1], t); } W.touchT(t, 2); });
  for (const e of new Set([P[0], P[P.length - 1]])) for (let d = 0; d < 4; d++) { const n = W.nbr(e, d); if (n >= 0 && W.met[n] && W.deg(W.mm[n]) < 2 && W.deg(W.mm[e]) < 2) { rec(n); linkM(W.mm, e, n); W.touchT(n, 2); } }
  W.rev.metro++;
};
W.canZone = t => !W.kind[t] && !W.road[t] && !W.rail[t] && !W.met[t] && !W.bid[t];
W.setZone = (t, z) => { rec(t); W.zone[t] = z; W.touchT(t, 0); W.rev.zone++; };
W.setTile = (k, t, v) => { rec(t); W[k][t] = v; W.touchT(t, 2); if (k === 'met') W.rev.metro++; if (k === 'junc' || k === 'xing') W.rev.road++; };
W.build = (id, f, lvl, state) => {
  for (let j = 0; j < f.h; j++) for (let i = 0; i < f.w; i++) { const t = at(f.x + i, f.z + j); rec(t); W.zone[t] = 0; W.tree[t] = 0; }
  const b = W.addB(id, f.x, f.z, f.w, f.h, f.r, lvl || 1, U.h2(f.x * 7 + f.z, W.nb), state === undefined ? 1 : state);
  if (b >= 0 && act) act.add.push([id, f.x, f.z]);
  W.reaccess();
  return b;
};
/* Remove whatever is on a plot. Returns what kind of thing went, or '' */
W.removeAt = t => {
  const b = W.bid[t] - 1;
  if (b >= 0) {
    if (D.B[W.bt[b]].fixed) return '';
    for (let j = 0; j < W.bh[b]; j++) for (let i = 0; i < W.bw[b]; i++) { const k = at(W.bx[b] + i, W.bz[b] + j); rec(k); W.zone[k] = 0; }
    wipeB(b); W.rev.zone++; return 'building';
  }
  if (W.met[t]) { rec(t); for (let d = 0; d < 4; d++) if (W.mm[t] >> d & 1) { const n = W.nbr(t, d); if (n >= 0) { rec(n); W.mm[n] &= ~(1 << (d ^ 2)); W.touchT(n, 2); } } W.met[t] = 0; W.mm[t] = 0; W.touchT(t, 2); W.rev.metro++; return 'metro'; }
  if (W.road[t]) { cutRoad(t); W.touchT(t, 2); return 'road'; }
  if (W.zone[t]) { rec(t); W.zone[t] = 0; W.touchT(t, 0); W.rev.zone++; return 'zone'; }
  if (W.wall[t]) { rec(t); W.wall[t] = 0; W.touchT(t, 1); return 'wall'; }
  if (W.tree[t]) { rec(t); W.tree[t] = 0; W.touchT(t, 0); return 'tree'; }
  return '';
};

/* ---------- Road shapes, shared by drawing and driving ---------- */
/* Direction a road takes as it leaves plot t through side d. Averaged with the neighbour, so bends flow. */
/* At a junction, the two sides that make the main line through it. Keeps diagonal roads straight past side streets. */
const PAIR = [[0, 2], [1, 3], [0, 1], [1, 2], [2, 3], [3, 0]];
const rawIn = (mask, t, d) => {           // direction a neighbour's road is heading as it enters t through side d
  const n = W.nbr(t, d); if (n < 0) return [-DX[d], -DZ[d]]; const m = mask[n];
  if (W.deg(m) === 2) { const o = m & ~(1 << (d ^ 2)); for (let e = 0; e < 4; e++) if (o >> e & 1 && e !== d) { const x = -DX[d] - DX[e], z = -DZ[d] - DZ[e]; return [x * .7071, z * .7071]; } }
  return [-DX[d], -DZ[d]];
};
W.through = (mask, t) => {
  const m = mask[t]; if (W.deg(m) < 3) return null; let best = null, bs = -9; const cls = mask === W.rm ? W.road : null;
  for (const [a, b] of PAIR) if (m >> a & 1 && m >> b & 1) { const p = rawIn(mask, t, a), q = rawIn(mask, t, b), k = cls ? Math.min(cls[W.nbr(t, a)], cls[W.nbr(t, b)]) : 0, corner = (a ^ b) & 1; let s = -(p[0] * q[0] + p[1] * q[1]) + k * .8; if (corner && s - k * .8 < .9) s -= 2; if (!corner) s += .05; if (s > bs) { bs = s; best = [a, b]; } }
  return best;
};
const dirOf = (mask, t, d) => {
  const m = mask[t], g = W.deg(m); let o = -1;
  if (g === 2) { for (let e = 0; e < 4; e++) if (m >> e & 1 && e !== d) o = e; } else if (g > 2) { const p = W.through(mask, t); if (p && p[0] === d) o = p[1]; else if (p && p[1] === d) o = p[0]; }
  if (o >= 0 && o !== (d ^ 2)) { const x = DX[d] - DX[o], z = DZ[d] - DZ[o]; return [x * .7071, z * .7071]; }
  return [DX[d], DZ[d]];
};
const TC = new Map(); let tcRev = '';
W.tangent = (mask, t, d) => {
  const rv = W.rev.road + '|' + W.rev.metro; if (rv !== tcRev) { tcRev = rv; for (const c of TC.values()) c.ok.fill(0); }
  let c = TC.get(mask); if (!c) { c = { ok: new Uint8Array(T * 4), v: new Array(T * 4) }; TC.set(mask, c); } const k = t * 4 + d; if (c.ok[k]) return c.v[k];
  const n = W.nbr(t, d), a = dirOf(mask, t, d); let r = a;
  if (n >= 0) { const b = dirOf(mask, n, d ^ 2), x = a[0] - b[0], z = a[1] - b[1], l = Math.hypot(x, z) || 1; r = [x / l, z / l]; }
  c.ok[k] = 1; c.v[k] = r; return r;
};
const DECK = W.DECK = .44, ROB = W.ROB = .7;
W.edgeY = (t, d, rail) => {
  const n = W.nbr(t, d), x = (t % N) + .5 + DX[d] * .5, z = ((t / N) | 0) + .5 + DZ[d] * .5;
  if (!rail && (W.xing[t] === 1 || (n >= 0 && W.xing[n] === 1))) return ROB + .3;
  if (W.wet(t) && (n < 0 || W.wet(n))) return DECK;
  return Math.max(W.H(x, z), .0);
};
/* A point on the way from side a to side b of plot t, s from 0 to 1. a or b may be -1 for the plot's middle. */
W.curve = (mask, t, a, b, s, out, rail) => {
  const x = (t % N) + .5, z = ((t / N) | 0) + .5;
  let ax = x, az = z, bx = x, bz = z, tax = 0, taz = 0, tbx = 0, tbz = 0, ya, yb;
  if (a >= 0) { const q = W.tangent(mask, t, a); ax += DX[a] * .5; az += DZ[a] * .5; tax = -q[0]; taz = -q[1]; ya = W.edgeY(t, a, rail); }
  if (b >= 0) { const q = W.tangent(mask, t, b); bx += DX[b] * .5; bz += DZ[b] * .5; tbx = q[0]; tbz = q[1]; yb = W.edgeY(t, b, rail); }
  if (a < 0) { tax = tbx; taz = tbz; ya = yb; } if (b < 0) { tbx = tax; tbz = taz; yb = ya; }
  const L = Math.max(.02, Math.hypot(bx - ax, bz - az)), s2 = s * s, s3 = s2 * s, h1 = 2 * s3 - 3 * s2 + 1, h2 = s3 - 2 * s2 + s, h3 = 3 * s2 - 2 * s3, h4 = s3 - s2;
  out[0] = h1 * ax + h2 * tax * L + h3 * bx + h4 * tbx * L;
  out[1] = ya + (yb - ya) * s;
  out[2] = h1 * az + h2 * taz * L + h3 * bz + h4 * tbz * L;
  const g1 = 6 * s2 - 6 * s, g2 = 3 * s2 - 4 * s + 1, g4 = 3 * s2 - 2 * s;
  let dx = g1 * ax + g2 * tax * L - g1 * bx + g4 * tbx * L, dz = g1 * az + g2 * taz * L - g1 * bz + g4 * tbz * L; const l = Math.hypot(dx, dz) || 1;
  out[3] = dx / l; out[4] = dz / l;
  return out;
};

/* ---------- Saving ---------- */
const SAVEL = ['road', 'rm', 'met', 'mm', 'zone', 'tree', 'junc', 'wall', 'xing', 'stop'];
W.save = () => {
  const o = { L: {}, n: 0 }, B = [];
  for (const k of SAVEL) o.L[k] = U.rle(W[k]);
  for (let b = 0; b < W.nb; b++) if (W.bt[b] && !D.B[W.bt[b]].fixed) { o.n++; B.push(W.bt[b], W.bx[b], W.bz[b], W.bw[b], W.bh[b], W.br[b], W.bl[b], W.bd[b] & 255, W.bd[b] >> 8, W.bs[b], Math.round(W.bp[b] * 200), W.bo[b] & 255, W.bo[b] >> 8, Math.round(W.bm[b])); }
  o.B = U.b64(Uint8Array.from(B));
  return o;
};
W.load = o => {
  for (const k of SAVEL) if (o.L[k]) W[k].set(U.unrle(o.L[k], T));
  const a = U.unb64(o.B); if (a.length !== o.n * 14) throw new Error('save buildings do not match');
  for (let i = 0; i < a.length; i += 14) if (D.B[a[i]]) W.putB([a[i], a[i + 1], a[i + 2], a[i + 3], a[i + 4], a[i + 5], a[i + 6], a[i + 7] | a[i + 8] << 8, a[i + 9], a[i + 10] / 200, a[i + 11] | a[i + 12] << 8, a[i + 13]]);
  W.dirty.fill(1); for (const k in W.rev) W.rev[k]++; W.reaccess(); W.stack = [];
};
W.addr = t => W.locN[W.loc[t]] || 'Nagar';
})();
