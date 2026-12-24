'use strict';
/* Nagar: roads. How a finger's trail becomes a road, how roads join, and the exact shape that drawing and driving share.
   A road crosses from plot to plot. For every crossing we keep where along the edge it happens and at what angle,
   so roads can bend and run at any angle while the city still thinks in plots. */
(function () {
const G = globalThis.G, { U, D, W } = G, N = D.N, T = N * N, TM = T - 1, T2 = T * 2, N1 = N + 1, DX = D.DX, DZ = D.DZ, PI = Math.PI;
const at = W.at, inside = W.inside, rec = W.rec;
const HALF = W.HALF = [0, .2, .3, .405]; W.WALK = [0, .245, .42, .5];
const DECKW = W.DECKW = .19, FLY = W.FLY = .66, DECK = W.DECK = .44, ROB = W.ROB = .7, LEAN = .08;
const PRICE = W.PRICE = [0, 2500, 6000, 18000];
W.FLYCOST = [0, 65000, 140000];

/* Side of node a that faces node b */
const side = W.side = (a, b) => { const d = (b & TM) - (a & TM); return d === 1 ? 1 : d === -1 ? 3 : d === N ? 2 : 0; };
/* The side where a ramp or a tunnel mouth meets the ground, or -1 */
const low = W.low = t => { const r = W.ramp[t]; return r > 0 && r < 5 ? r - 1 : -1; };
const code = (x, z) => { let a = Math.atan2(z, x); if (a < 0) a += PI; return 1 + Math.round(a / PI * 254) % 254; };
const crossX = (n, d) => n % N + .5 + DX[d] * .5 + (d & 1 ? 0 : W.sl[n * 4 + d] / 254), crossZ = (n, d) => ((n & TM) / N | 0) + .5 + DZ[d] * .5 + (d & 1 ? W.sl[n * 4 + d] / 254 : 0);
const bent = n => { const m = W.rm[n], i = n * 4; return !!(m & 1 && W.an[i] || m & 2 && W.an[i + 1] || m & 4 && W.an[i + 2] || m & 8 && W.an[i + 3]); };
W.bent = bent;

/* ---------- The network: who can drive where ---------- */
const FO = W.FO = new Int32Array(T2 + 1), FL = W.FL = new Uint16Array(T2 * 8), BO = W.BO = new Int32Array(T2 + 1), BL = W.BL = new Uint16Array(T2 * 8);
W.len = new Float32Array(T2).fill(1); W.covL = []; W.hold = false; W.anyOne = false; W.anyUp = false;
let netRev = -1;
W.net = () => {
  if (netRev === W.rev.road || W.hold) return; netRev = W.rev.road; let f = 0, b = 0, one = 0;
  for (let n = 0; n < T2; n++) {
    FO[n] = f; BO[n] = b; const m = W.rm[n]; if (!m || !W.road[n]) continue; const t = n & TM, up = n >= T, no = W.no[n], lo = up ? low(t) : -1; one |= no;
    for (let d = 0; d < 4; d++) {
      if (!(m >> d & 1)) continue; const q = W.nbr(t, d); if (q < 0) continue; const e = d ^ 2;
      if (!up) {
        if (W.road[q] && W.rm[q] >> e & 1) { if (!(no >> d & 1)) FL[f++] = q; if (!(W.no[q] >> e & 1)) BL[b++] = q; }
        if (low(q) === e && W.road[q + T]) { if (!(no >> d + 4 & 1)) FL[f++] = q + T; if (!(W.no[q + T] >> e & 1)) BL[b++] = q + T; }
      } else if (lo === d) { if (W.road[q] && W.rm[q] >> e & 1) { if (!(no >> d & 1)) FL[f++] = q; if (!(W.no[q] >> e + 4 & 1)) BL[b++] = q; } }
      else if (W.road[q + T] && W.rm[q + T] >> e & 1 && low(q) !== e) { if (!(no >> d & 1)) FL[f++] = q + T; if (!(W.no[q + T] >> e & 1)) BL[b++] = q + T; }
    }
  }
  FO[T2] = f; BO[T2] = b; W.anyOne = one > 0; W.anyUp = W.lev.some(v => v > 0); lean();
};

/* Join side d of node a to node b. An edge that is already in use keeps its shape. */
function link(a, b, d, o, c) {
  const e = d ^ 2, i = a * 4 + d, j = b * 4 + e; rec(a); rec(b);
  if (W.rm[a] >> d & 1) { o = W.sl[i]; c = W.an[i]; } else if (W.rm[b] >> e & 1) { o = W.sl[j]; c = W.an[j]; }
  W.sl[i] = W.sl[j] = o || 0; W.an[i] = W.an[j] = c || 0; W.rm[a] |= 1 << d; W.rm[b] |= 1 << e;
}
/* on: only from a to b. off: both ways. */
function oneWay(a, b, d, on) {
  const e = d ^ 2, ka = a < T && b >= T ? d + 4 : d, kb = b < T && a >= T ? e + 4 : e; rec(a); rec(b);
  W.no[a] &= ~(1 << ka); W.no[b] &= ~(1 << kb); if (on) W.no[b] |= 1 << kb;
}
/* Write down the angle of an edge that was drawn on the plain grid */
function setEdge(n, d) {
  if (W.an[n * 4 + d]) return; const g = W.tangent(W.rm, n, d), c = code(g[0], g[1]), q = W.nbr(n & TM, d), e = d ^ 2; rec(n); W.an[n * 4 + d] = c;
  if (n < T && q >= 0 && W.road[q] && W.rm[q] >> e & 1) { rec(q); W.an[q * 4 + e] = c; }
}
/* A ground plot picks up any ramp whose foot rests on it */
function foot(t) { for (let d = 0; d < 4; d++) { const q = W.nbr(t, d); if (q < 0 || low(q) !== (d ^ 2)) continue; if (W.rm[t] >> d & 1) { setEdge(t, d); const i = t * 4 + d, j = (q + T) * 4 + (d ^ 2); rec(q); W.sl[j] = W.sl[i]; W.an[j] = W.an[i]; W.rm[q + T] |= 1 << (d ^ 2); } else link(t, q + T, d, 0, 0); } }
/* For a plain two-ended piece of one-way road, the side traffic leaves by. Otherwise -1. */
W.oneOut = n => { const m = W.rm[n], no = W.no[n] & 15; if (!no || W.deg(m) !== 2) return -1; let a = -1, b = -1; for (let d = 0; d < 4; d++) if (m >> d & 1) { if (a < 0) a = d; else b = d; } const x = no >> a & 1, y = no >> b & 1; return x && !y ? b : y && !x ? a : -1; };

/* ---------- Shapes ---------- */
/* At a junction, the two sides that make the main line through it. Keeps diagonal and curved roads flowing past side streets. */
const PAIR = [[0, 2], [1, 3], [0, 1], [1, 2], [2, 3], [3, 0]];
const outward = (n, d) => { const a = (W.an[n * 4 + d] - 1) / 254 * PI, x = Math.cos(a), z = Math.sin(a), k = x * DX[d] + z * DZ[d] < 0 ? -1 : 1; return [x * k, z * k]; };
const rawIn = (mask, n, d) => {           // direction a road is heading as it enters n through side d
  if (mask === W.rm && W.an[n * 4 + d]) { const o = outward(n, d); return [-o[0], -o[1]]; }
  const q = W.nbr(n & TM, d); if (q < 0) return [-DX[d], -DZ[d]]; const m = mask[q + (n - (n & TM))];
  if (W.deg(m) === 2) { const o = m & ~(1 << (d ^ 2)); for (let e = 0; e < 4; e++) if (o >> e & 1 && e !== d) { const x = -DX[d] - DX[e], z = -DZ[d] - DZ[e]; return [x * .7071, z * .7071]; } }
  return [-DX[d], -DZ[d]];
};
W.through = (mask, n) => {
  const m = mask[n]; if (W.deg(m) < 3) return null; let best = null, bs = -9; const cls = mask === W.rm ? W.road : null, t = n & TM, u = n - t;
  for (const [a, b] of PAIR) if (m >> a & 1 && m >> b & 1) { const p = rawIn(mask, n, a), q = rawIn(mask, n, b), A = W.nbr(t, a), B = W.nbr(t, b), k = cls && A >= 0 && B >= 0 ? Math.min(cls[A + u], cls[B + u]) : 0, corner = (a ^ b) & 1; let s = -(p[0] * q[0] + p[1] * q[1]) + k * .8; if (corner && s - k * .8 < .9) s -= 2; if (!corner) s += .05; if (s > bs) { bs = s; best = [a, b]; } }
  return best;
};
const dirOf = (mask, n, d) => {
  const m = mask[n], g = W.deg(m); let o = -1;
  if (g === 2) { for (let e = 0; e < 4; e++) if (m >> e & 1 && e !== d) o = e; } else if (g > 2) { const p = W.through(mask, n); if (p && p[0] === d) o = p[1]; else if (p && p[1] === d) o = p[0]; }
  if (o >= 0 && o !== (d ^ 2)) { const x = DX[d] - DX[o], z = DZ[d] - DZ[o]; return [x * .7071, z * .7071]; }
  return [DX[d], DZ[d]];
};
/* Direction a road takes as it leaves node n through side d. On the plain grid it is averaged with the neighbour, so bends flow. */
const TC = new Map(); let tcRev = '';
W.tangent = (mask, n, d) => {
  const rv = W.rev.road + '|' + W.rev.metro; if (rv !== tcRev) { tcRev = rv; for (const c of TC.values()) c.ok.fill(0); }
  let c = TC.get(mask); if (!c) { c = { ok: new Uint8Array(mask.length * 4), v: new Array(mask.length * 4) }; TC.set(mask, c); } const k = n * 4 + d; if (c.ok[k]) return c.v[k];
  let r; if (mask === W.rm && W.an[k]) r = outward(n, d);
  else { const q = W.nbr(n & TM, d), a = dirOf(mask, n, d); r = a; if (q >= 0) { const b = dirOf(mask, q + (n - (n & TM)), d ^ 2), x = a[0] - b[0], z = a[1] - b[1], l = Math.hypot(x, z) || 1; r = [x / l, z / l]; } }
  c.ok[k] = 1; c.v[k] = r; return r;
};
/* Where a node's arms meet */
const midC = new Map(); let midRev = -1;
W.mid = n => {
  if (midRev !== W.rev.road) { midRev = W.rev.road; midC.clear(); } let m = midC.get(n); if (m) return m;
  m = { x: n % N + .5, z: ((n & TM) / N | 0) + .5, th: null, dx: 0, dz: 0, bent: false };
  if (bent(n)) {
    m.bent = true; const L = []; for (let d = 0; d < 4; d++) if (W.rm[n] >> d & 1) L.push(d); const P = d => [crossX(n, d), crossZ(n, d)];
    if (L.length === 1) { const p = P(L[0]), g = W.tangent(W.rm, n, L[0]); m.x = p[0] - g[0] * .5; m.z = p[1] - g[1] * .5; }
    else {
      const th = m.th = L.length === 2 ? L : W.through(W.rm, n), a = P(th[0]), b = P(th[1]), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, rest = L.filter(d => !th.includes(d)); m.dx = (b[0] - a[0]) / l; m.dz = (b[1] - a[1]) / l;
      /* halfway along the smooth line from a to b */
      const ga = W.tangent(W.rm, n, th[0]), gb = W.tangent(W.rm, n, th[1]), hx = (a[0] + b[0]) / 2 + (-ga[0] - gb[0]) * l / 8, hz = (a[1] + b[1]) / 2 + (-ga[1] - gb[1]) * l / 8; m.x = hx; m.z = hz;
      if (rest.length) { const c = P(rest[0]), e = rest.length > 1 ? P(rest[1]) : null, g = W.tangent(W.rm, n, rest[0]), ex = e ? e[0] - c[0] : -g[0], ez = e ? e[1] - c[1] : -g[1], q = m.dx * ez - m.dz * ex; if (Math.abs(q) > .25) { const k = ((c[0] - hx) * ez - (c[1] - hz) * ex) / q, f = U.clamp(k, -l * .3, l * .3); m.x = hx + m.dx * f; m.z = hz + m.dz * f; } }
    }
  }
  midC.set(n, m); return m;
};
/* Heights. Decks follow the land gently and step over the river. */
const landY = (x, z) => Math.max(W.H(x, z), 0);
const baseY = (x, z) => { const h = landY(x, z), S = W.SD, i = Math.min(N - 1, Math.max(0, x | 0)), j = Math.min(N - 1, Math.max(0, z | 0)), fx = U.sat(x - i), fz = U.sat(z - j), k = j * N1 + i, sd = (S[k] * (1 - fx) + S[k + 1] * fx) * (1 - fz) + (S[k + N1] * (1 - fx) + S[k + N1 + 1] * fx) * fz; return sd < 3 ? U.lerp(.42, h, U.smooth(.5, 3, sd)) : h; };
W.baseY = baseY;
const rise = (t, d) => { const r = W.ramp[t]; if (!r) return 1; const s = r > 4 ? .5 : 0; return d < 0 ? s + .25 : d === ((r - 1) & 3) ? s : s + .5; };
W.edgeY = (n, d, rail) => {
  const t = n & TM, q = W.nbr(t, d), o = rail ? 0 : W.sl[n * 4 + d] / 254, x = (t % N) + .5 + DX[d] * .5 + (d & 1 ? 0 : o), z = ((t / N) | 0) + .5 + DZ[d] * .5 + (d & 1 ? o : 0);
  if (n >= T) return W.lev[t] === 2 || rise(t, d) === 0 ? landY(x, z) : baseY(x, z);
  if (!rail && (W.xing[t] === 1 || (q >= 0 && W.xing[q] === 1))) return ROB + .3;
  if (W.wet(t) && (q < 0 || W.wet(q))) return DECK;
  return landY(x, z);
};
/* A point on the way from side a to side b of node n, s from 0 to 1. a or b may be -1 for the place where the arms meet. */
W.curve = (mask, n, a, b, s, out, rail) => {
  const t = n & TM, own = mask === W.rm, x = (t % N) + .5, z = ((t / N) | 0) + .5, i = n * 4;
  let ax = x, az = z, bx = x, bz = z, tax = 0, taz = 0, tbx = 0, tbz = 0, ya, yb;
  if (a >= 0) { const q = W.tangent(mask, n, a), o = own ? W.sl[i + a] / 254 : 0; ax += DX[a] * .5 + (a & 1 ? 0 : o); az += DZ[a] * .5 + (a & 1 ? o : 0); tax = -q[0]; taz = -q[1]; ya = W.edgeY(n, a, rail); }
  if (b >= 0) { const q = W.tangent(mask, n, b), o = own ? W.sl[i + b] / 254 : 0; bx += DX[b] * .5 + (b & 1 ? 0 : o); bz += DZ[b] * .5 + (b & 1 ? o : 0); tbx = q[0]; tbz = q[1]; yb = W.edgeY(n, b, rail); }
  if (a < 0 || b < 0) {
    const m = own ? W.mid(n) : null; if (m) { if (a < 0) { ax = m.x; az = m.z; } if (b < 0) { bx = m.x; bz = m.z; } }
    if (a < 0 && b < 0) { ya = yb = n >= T ? baseY(ax, az) : W.wet(t) ? DECK : landY(ax, az); tax = tbx = 1; }
    else {
      const e = a < 0 ? b : a; let gx = a < 0 ? tbx : tax, gz = a < 0 ? tbz : taz;
      if (m && m.bent) { if (m.th && (e === m.th[0] || e === m.th[1])) { const k = (a < 0) === (e === m.th[1]) ? 1 : -1; gx = m.dx * k; gz = m.dz * k; } else { const l = Math.hypot(bx - ax, bz - az); if (l > .05) { gx = (bx - ax) / l; gz = (bz - az) / l; } } }
      if (a < 0) { tax = gx; taz = gz; ya = yb; } else { tbx = gx; tbz = gz; yb = ya; }
    }
  }
  const L = Math.max(.02, Math.hypot(bx - ax, bz - az)), s2 = s * s, s3 = s2 * s, h1 = 2 * s3 - 3 * s2 + 1, h2 = s3 - 2 * s2 + s, h3 = 3 * s2 - 2 * s3, h4 = s3 - s2;
  out[0] = h1 * ax + h2 * tax * L + h3 * bx + h4 * tbx * L;
  out[1] = ya + (yb - ya) * s; if (n >= T && W.lev[t] === 1) { const f = U.lerp(rise(t, a), rise(t, b), s); out[1] += FLY * f * f * (3 - 2 * f); }
  out[2] = h1 * az + h2 * taz * L + h3 * bz + h4 * tbz * L;
  const g1 = 6 * s2 - 6 * s, g2 = 3 * s2 - 4 * s + 1, g4 = 3 * s2 - 2 * s;
  let dx = g1 * ax + g2 * tax * L - g1 * bx + g4 * tbx * L, dz = g1 * az + g2 * taz * L - g1 * bz + g4 * tbz * L; const l = Math.hypot(dx, dz) || 1;
  out[3] = dx / l; out[4] = dz / l;
  return out;
};
/* How long each piece is, and which neighbouring plots a bent road leans over (nobody can build there) */
const c5 = [0, 0, 0, 0, 0];
const deep = (x, z) => { const fx = x - Math.floor(x), fz = z - Math.floor(z); return Math.min(fx, 1 - fx, fz, 1 - fz); };
W.dep = new Float32Array(T);
function lean() {
  for (const t of W.covL) W.dep[t] = 0; W.len.fill(1); W.cov.fill(0); W.covL = [];
  const cover = (n, x, z) => { const i = Math.floor(x), j = Math.floor(z); if (!inside(i, j)) return; const t = at(i, j); if (t === (n & TM) || W.road[t] || W.kind[t] || W.rail[t]) return; const k = deep(x, z); if (k < LEAN) return; if (!W.dep[t]) { W.covL.push(t); if (!W.bid[t]) W.cov[t] = 1; } if (k > W.dep[t]) W.dep[t] = k; };
  for (let n = 0; n < T2; n++) {
    const c = W.road[n], m = W.rm[n]; if (!c || !m) continue; let a = -1, b = -1, k = 0; for (let d = 0; d < 4; d++) if (m >> d & 1) { if (a < 0) a = d; else if (b < 0) b = d; k++; }
    if (k === 2) W.len[n] = U.clamp(Math.hypot(crossX(n, a) - crossX(n, b), crossZ(n, a) - crossZ(n, b)), .2, 1.2);
    if (n >= T && W.lev[n & TM] === 2 && !W.ramp[n & TM] || !bent(n)) continue; const hw = n < T ? HALF[c] : DECKW + .03;
    const run = (p, q) => { for (let i = 0; i <= 6; i++) { W.curve(W.rm, n, p, q, i / 6, c5); for (const e of [-1, 1]) cover(n, c5[0] - c5[4] * hw * e, c5[2] + c5[3] * hw * e); } };
    if (k === 2) run(a, b); else for (let d = 0; d < 4; d++) if (m >> d & 1) run(d, -1);
  }
}

/* ---------- From a finger's trail to a road ---------- */
const hyp = Math.hypot, lenOf = L => { let s = 0; for (let i = 1; i < L.length; i++) s += hyp(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); return s; };
const resample = (L, h) => { const tot = lenOf(L), n = Math.max(1, Math.round(tot / h)), st = tot / n, o = [L[0].slice()]; let want = st, run = 0; for (let i = 1; i < L.length && o.length < n; i++) { const a = L[i - 1], b = L[i], l = hyp(b[0] - a[0], b[1] - a[1]); while (l > 0 && run + l >= want - 1e-9 && o.length < n) { const f = (want - run) / l; o.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); want += st; } run += l; } o.push(L[L.length - 1].slice()); return o; };
W.resample = resample;
/* The road under or beside a finger, or else the middle of the plot */
const grab = (x, z, kind) => {
  const i0 = U.clamp(Math.floor(x), 0, N - 1), j0 = U.clamp(Math.floor(z), 0, N - 1); let best = null, bd = .95;
  for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) { if (!inside(i, j)) continue; const t = at(i, j), n = kind && W.lev[t] === kind && !W.ramp[t] ? t + T : t; if (!W.road[n]) continue; const m = W.mid(n), d = hyp(m.x - x, m.z - z) * (t === at(i0, j0) ? .55 : 1) * (n >= T ? .8 : 1); if (d < bd) { bd = d; best = { x: m.x, z: m.z, t, n }; } }
  return best || { x: i0 + .5, z: j0 + .5, t: at(i0, j0), n: -1 };
};
W.grab = grab;
/* The way a road is heading where it stops, so a new piece can carry straight on */
const heading = n => { if (n < 0 || W.deg(W.rm[n]) !== 1) return null; for (let d = 0; d < 4; d++) if (W.rm[n] >> d & 1) { const g = W.tangent(W.rm, n, d); return [-g[0], -g[1]]; } return null; };

/* Follow a smooth line across the plots, noting where and how it crosses each edge */
function trace(L) {
  const P = [], g = [], K = L.length, tan = L.map((p, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(K - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
  let i = Math.floor(L[0][0]), j = Math.floor(L[0][1]); P.push(at(i, j));
  for (let k = 1; k < K; k++) {
    const x0 = L[k - 1][0], z0 = L[k - 1][1], dx = L[k][0] - x0, dz = L[k][1] - z0;
    for (let guard = 0; guard < 12; guard++) {
      const tx = dx > 0 ? (i + 1 - x0) / dx : dx < 0 ? (i - x0) / dx : 9, tz = dz > 0 ? (j + 1 - z0) / dz : dz < 0 ? (j - z0) / dz : 9, u = Math.min(tx, tz); if (u > 1) break;
      const d = tx <= tz ? (dx > 0 ? 1 : 3) : dz > 0 ? 2 : 0, f = U.sat(u), off = d & 1 ? z0 + dz * f - j - .5 : x0 + dx * f - i - .5;
      let gx = U.lerp(tan[k - 1][0], tan[k][0], f), gz = U.lerp(tan[k - 1][1], tan[k][1], f); if (d & 1) { if (Math.abs(gx) < .28) gx = .28 * DX[d]; } else if (Math.abs(gz) < .28) gz = .28 * DZ[d];
      i += DX[d]; j += DZ[d]; if (!inside(i, j)) return { P, g }; const q = at(i, j);
      if (P.length > 1 && P[P.length - 2] === q) { P.pop(); g.pop(); } else { P.push(q); g.push([U.clamp(Math.round(off * 254), -127, 127), code(gx, gz)]); }
    }
  }
  /* a knot tighter than a plot or two is only a wobble */
  for (let a = 0; a < P.length; a++) for (let b = Math.min(P.length - 1, a + 4); b > a; b--) if (P[a] === P[b]) { P.splice(a + 1, b - a); g.splice(a, b - a); break; }
  return { P, g };
}
/* Bend a line so it meets the railway straight on */
function square(L) {
  for (let i = 1; i < L.length; i++) {
    const a = L[i - 1], b = L[i], t = at(U.clamp(Math.floor((a[0] + b[0]) / 2), 0, N - 1), U.clamp(Math.floor((a[1] + b[1]) / 2), 0, N - 1)), m = W.rail[t] ? W.lm[t] : 0; if (m !== 10 && m !== 5) continue;
    const k = m === 10 ? 1 : 0, o = 1 - k, mid = (k ? (t / N | 0) : t % N) + .5; if ((a[k] < mid) === (b[k] < mid)) continue;
    const c = Math.floor(U.lerp(a[o], b[o], (mid - a[k]) / ((b[k] - a[k]) || 1))) + .5, run = (s) => { for (let j = s > 0 ? i : i - 1; j >= 0 && j < L.length; j += s) { const e = Math.abs(L[j][k] - mid); if (e > 2.6) break; L[j][o] = U.lerp(L[j][o], c, 1 - U.smooth(.65, 2.6, e)); } }; run(-1); run(1); i += 2;
  }
  return L;
}
const diagOf = P => { for (let i = 2; i < P.length; i++) if (P[i] - P[i - 1] !== P[i - 1] - P[i - 2]) return true; return false; };
/* Points to draw for a road made on the plain grid */
const gridLine = P => { if (P.length < 2) return [[P[0] % N + .5, (P[0] / N | 0) + .5]]; const c = t => [t % N + .5, (t / N | 0) + .5]; if (!diagOf(P)) return [c(P[0]), c(P[P.length - 1])]; const o = [c(P[0])]; for (let i = 1; i < P.length; i++) { const a = c(P[i - 1]), b = c(P[i]); o.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); } o.push(c(P[P.length - 1])); return o; };
W.gridLine = gridLine;

/* raw: the trail, in plots. mode: 'free' follows the finger, 'line' runs straight. kind: 1 flyover, 2 tunnel. */
W.shape = (raw, mode, kind) => {
  const A = grab(raw[0][0], raw[0][1], kind), B = grab(raw[raw.length - 1][0], raw[raw.length - 1][1], kind);
  if (A.t === B.t && (mode === 'line' || lenOf(raw) < 5)) return { P: [A.t], g: null, L: [[A.x, A.z]] };
  const dx = B.x - A.x, dz = B.z - A.z, chord = hyp(dx, dz) || .001; let bow = 0; for (const p of raw) bow = Math.max(bow, Math.abs((p[0] - A.x) * dz - (p[1] - A.z) * dx) / chord);
  let L;
  if (mode === 'line' || (bow < Math.max(.6, chord * .075) && lenOf(raw) < chord * 1.3 + 1)) {
    /* true it up to the grid when it is nearly level, upright or at 45 degrees */
    const q = Math.atan2(dz, dx) / (PI / 4), P = W.line(A.t % N, A.t / N | 0, B.t % N, B.t / N | 0, true), e = P[P.length - 1];
    if (Math.abs(q - Math.round(q)) < .19 && (B.n < 0 || e === B.t || W.road[e]) && !(A.n >= 0 && W.mid(A.n).bent) && !(B.n >= 0 && W.mid(B.n).bent) && (kind || !diagOf(P) || !P.some(t => W.rail[t]))) return { P, g: null, L: gridLine(P) };
    L = resample([[A.x, A.z], [B.x, B.z]], .3);
  } else {
    L = resample([[A.x, A.z]].concat(raw.slice(1, -1), [[B.x, B.z]]), .35); let lo = 0, hi = L.length - 1; const n = hi;
    const ease = (h, p, s) => { if (!h || n < 8) return 0; const q = L[s > 0 ? 6 : n - 6], x = q[0] - p.x, z = q[1] - p.z, l = hyp(x, z) || 1; if ((x * h[0] + z * h[1]) / l < .5) return 0; for (let i = 1; i <= 2; i++) L[s > 0 ? i : n - i] = [p.x + h[0] * .35 * i, p.z + h[1] * .35 * i]; return 2; };
    lo = ease(heading(A.n), A, 1); hi = n - ease(heading(B.n), B, -1);
    const smooth = k => { for (let r = 0; r < k; r++) { let pr = L[lo]; for (let i = lo + 1; i < hi; i++) { const c = L[i], nx = L[i + 1], v = [c[0] * .5 + (pr[0] + nx[0]) * .25, c[1] * .5 + (pr[1] + nx[1]) * .25]; pr = c; L[i] = v; } } }; smooth(26);
    for (let k = 0; k < 3; k++) { let tight = 0; for (let i = 1; i < n; i++) { const a = L[i - 1], b = L[i], c = L[i + 1], u = Math.atan2(b[1] - a[1], b[0] - a[0]), v = Math.atan2(c[1] - b[1], c[0] - b[0]); let w = Math.abs(v - u); if (w > PI) w = 2 * PI - w; tight = Math.max(tight, w / (hyp(c[0] - b[0], c[1] - b[1]) || 1)); } if (tight < 1.05) break; smooth(18); }
    L = resample(L, .3);
  }
  if (!kind) L = square(L); const r = trace(L); return { P: r.P, g: r.g, L };
};

/* ---------- Planning: price, what must go, and why not ---------- */
const nameB = b => D.B[W.bt[b]].n;
const canGo = (out, seen, b) => { if (seen.has(b)) return true; if (W.bt[b] >= 4) { out.err = nameB(b) + ' is in the way'; return false; } seen.add(b); out.demo.push(b); out.cost += 12000 * W.bl[b] * W.bl[b] * W.bw[b]; return true; };
/* Zoned buildings under the edge of a bent road have to go too */
function planEdge(out, L, hw, on, seen) {
  if (!L || L.length < 2) return true; const Q = resample(L, .2);
  for (let i = 0; i < Q.length; i++) {
    const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * hw, nz = (b[0] - a[0]) / l * hw;
    for (const e of [-1, 1]) { const x = Q[i][0] + nx * e, z = Q[i][1] + nz * e; if (!inside(Math.floor(x), Math.floor(z))) continue; const t = at(Math.floor(x), Math.floor(z)); if (on.has(t) || W.road[t]) continue; const k = deep(x, z); if (k < LEAN) continue; if (W.rail[t]) { if (k > .27) { out.err = 'Too close to the railway'; return false; } continue; } const q = W.bid[t] - 1; if (q >= 0 && !canGo(out, seen, q)) return false; }
  }
  return true;
}
/* path: a list of plots, or what W.shape returned */
W.planRoad = (path, cls, opt) => {
  const R = Array.isArray(path) ? { P: path, g: null, L: null } : path, P = R.P, g = R.g, o = opt || {}, out = { P, g, L: R.L, cls, one: o.one ? 1 : 0, cost: 0, demo: [], err: '', bridge: 0 }, seen = o.seen || new Set(), paid = o.paid || new Set(), on = new Set(P);
  if (P.length < 1) { out.err = 'Drag to draw'; return out; }
  for (let i = 0; i < P.length; i++) {
    const t = P[i], b = W.bid[t] - 1, wet = W.wet(t), sp = i ? side(t, P[i - 1]) : -1, sn = i + 1 < P.length ? side(t, P[i + 1]) : -1;
    if (W.kind[t] === 3) { out.err = 'The lake is in the way'; return out; }
    if (W.met[t] === 2 && !W.road[t]) { out.err = 'A metro station is in the way'; return out; }
    if (W.rail[t]) { const m = W.lm[t]; if (sp < 0 || sn < 0 || (sp ^ 2) !== sn || !((m === 5 && sp & 1) || (m === 10 && !(sp & 1)))) { out.err = 'Cross the tracks straight on'; return out; } }
    if (W.ramp[t]) { const m = W.rm[t + T]; if ((sp >= 0 && !(m >> sp & 1)) || (sn >= 0 && !(m >> sn & 1))) { out.err = 'A ramp is in the way'; return out; } }
    if (wet) { if (cls < 2) { out.err = 'A gali cannot bridge the river'; return out; } out.bridge++; }
    if (b >= 0 && !canGo(out, seen, b)) return out;
    if (W.road[t] < cls && !paid.has(t)) { paid.add(t); const l = g && i && i + 1 < P.length ? U.clamp(pieceLen(P, g, i), .4, 1.1) : 1; out.cost += (PRICE[cls] - PRICE[W.road[t]] * .5) * (wet ? 8 : 1) * l; }
  }
  if (g) planEdge(out, R.L, HALF[cls], on, seen);
  out.cost = Math.round(out.cost / 100) * 100;
  return out;
};
const edgeAt = (t, d, o) => [t % N + .5 + DX[d] * .5 + (d & 1 ? 0 : o / 254), (t / N | 0) + .5 + DZ[d] * .5 + (d & 1 ? o / 254 : 0)];
const pieceLen = (P, g, i) => { const a = edgeAt(P[i], side(P[i], P[i - 1]), g[i - 1][0]), b = edgeAt(P[i], side(P[i], P[i + 1]), g[i][0]); return hyp(a[0] - b[0], a[1] - b[1]); };

W.buildRoad = (plan, cls) => {
  const P = plan.P, g = plan.g; let fresh = 0; cls = cls || plan.cls; const was = [P[0], P[P.length - 1]].map(t => W.road[t] ? W.deg(W.rm[t]) : -1);
  for (const b of plan.demo) if (W.bt[b]) W.wipeB(b);
  for (let i = 0; i < P.length; i++) {
    const t = P[i]; rec(t);
    if (!W.road[t]) { fresh++; W.zone[t] = 0; W.tree[t] = 0; }
    W.road[t] = Math.max(W.road[t], W.ramp[t] ? 3 : cls);
    if (i) { const a = P[i - 1], d = side(a, t), q = g ? g[i - 1] : null; link(a, t, d, q ? q[0] : 0, q ? q[1] : 0); if (plan.one) oneWay(a, t, d, 1); }
    W.touchT(t, 2);
  }
  [P[0], P[P.length - 1]].forEach((e, i) => {      // ends join whatever they reach
    if (g && was[i] > 1) return;
    for (let d = 0; d < 4; d++) {
      const n = W.nbr(e, d); if (n < 0 || !W.road[n] || W.rail[n] || W.rail[e] || W.rm[e] >> d & 1) continue;
      if (W.wet(n) !== W.wet(e) && P.length > 1) continue;
      link(e, n, d, 0, 0); W.touchT(n, 2);
    }
  });
  for (const t of P) foot(t);
  W.rev.road++; W.reaccess(); clearEdges();
  return fresh;
};
const clearEdges = () => { let n = 0; for (const t of W.covL) { const b = W.bid[t] - 1; if (b >= 0) { if (W.dep[t] < .2 || W.bt[b] > 3) continue; W.wipeB(b); W.cov[t] = 1; } if (!W.zone[t] && !W.tree[t]) continue; rec(t); W.zone[t] = 0; W.tree[t] = 0; W.touchT(t, 0); n++; } if (n) W.rev.zone++; };

W.cutRoad = t => {
  rec(t); W.road[t] = 0; W.junc[t] = 0; W.xing[t] = 0; W.stop[t] = 0;
  for (let d = 0; d < 4; d++) if (W.rm[t] >> d & 1) { const n = W.nbr(t, d), e = d ^ 2; if (n < 0) continue; rec(n); W.no[n] &= ~(1 << e); if (low(t) !== d) { W.rm[n] &= ~(1 << e); if (W.deg(W.rm[n]) < 3) W.junc[n] = 0; } W.touchT(n, 1); }
  W.rm[t] = 0; W.no[t] = 0; W.sl.fill(0, t * 4, t * 4 + 4); W.an.fill(0, t * 4, t * 4 + 4); W.rev.road++;
};

/* ---------- Flyovers and tunnels ---------- */
/* Every edge along a path, with its angle written out */
const edges = R => {
  const P = R.P; if (R.g) return R.g; const dg = diagOf(P), sx = Math.sign(P[P.length - 1] % N - P[0] % N), sz = Math.sign((P[P.length - 1] / N | 0) - (P[0] / N | 0)), pure = !dg || Math.abs(P[P.length - 1] % N - P[0] % N) === Math.abs((P[P.length - 1] / N | 0) - (P[0] / N | 0));
  return P.slice(1).map((t, i) => { if (dg && pure) return [0, code(sx, sz)]; const c = k => P[U.clamp(k, 0, P.length - 1)], x = c(i + 1) % N + c(i + 2) % N - c(i) % N - c(i - 1) % N, z = (c(i + 1) / N | 0) + (c(i + 2) / N | 0) - (c(i) / N | 0) - (c(i - 1) / N | 0); return [0, code(x, z)]; });
};
W.planFly = (R, kind, opt) => {
  const o = opt || {}, P = R.P, n = P.length - 1, g = edges(R), k = kind === 1 ? 2 : 1, cls = o.cls || 2, out = { P, g, L: R.L, kind, cls, one: o.one ? 1 : 0, cost: 0, demo: [], err: '', i0: 0, j0: 0 }, seen = new Set(), paid = new Set(), what = kind === 1 ? 'flyover' : 'tunnel';
  const short = kind === 1 ? 'Drag further. A flyover needs 7 plots with its ramps' : 'Drag further. A tunnel needs at least 5 plots';
  if (n < k * 2 + 2) { out.err = short; return out; }
  const deck = t => W.lev[t] === kind && !W.ramp[t];
  const okR = i => { if (i < 1 || i > n - 1 || P.indexOf(P[i]) !== P.lastIndexOf(P[i])) return false; const t = P[i], b = W.bid[t] - 1; if (W.lev[t] || W.kind[t] || W.rail[t] || W.xing[t] || W.met[t] === 2 || W.junc[t] === 2 || b >= 0 && W.bt[b] >= 4) return false; if (W.road[t]) { const x = W.rm[t] & ~(1 << side(t, P[i - 1]) | 1 << side(t, P[i + 1])); if (W.deg(x) > 1 || x && !(W.rm[t] & ~x)) return false; }      // beside a side street is fine, across a road is not
     for (let d = 0; d < 4; d++) { const q = W.nbr(t, d); if (q >= 0 && low(q) === (d ^ 2)) return false; } return true; };
  const okF = t => !W.rail[t] && W.kind[t] !== 3 && !W.ramp[t] && !W.wet(t);
  let i0 = -1, j0 = -1;
  if (deck(P[0])) i0 = -k; else for (let i = 0; i + k < n && i0 === -1; i++) { let ok = okF(P[i]); for (let q = 1; q <= k; q++) ok = ok && okR(i + q); if (ok) i0 = i; }
  if (deck(P[n])) j0 = n + k; else for (let j = n; j - k > 0 && j0 === -1; j--) { let ok = okF(P[j]); for (let q = 1; q <= k; q++) ok = ok && okR(j - q); if (ok) j0 = j; }
  if (i0 === -1 || j0 === -1) { out.err = 'No clear ground for the ' + (kind === 1 ? 'ramps' : 'tunnel mouths') + '. They need ' + (kind === 1 ? 'two plots' : 'a plot') + ' without a crossing at each end'; return out; }
  if (j0 - i0 < k * 2 + 2) { out.err = i0 > 0 || j0 < n ? 'No room for ramps between the crossings. Start further back' : short; return out; }
  out.i0 = i0; out.j0 = j0; out.clears = 0; out.misses = 0; const price = W.FLYCOST[kind];
  P.forEach((t, i) => { const x = W.road[t] && (W.deg(W.rm[t]) > 2 || W.rail[t] && !W.xing[t]); if (!x) return; if (i > i0 + k && i < j0 - k) out.clears++; else if (W.deg(W.rm[t]) > 3 && i > 0 && i < n) out.misses++; });
  for (let i = Math.max(0, i0 + 1); i <= Math.min(n, j0 - 1); i++) {
    const t = P[i], ramp = i - i0 <= k || j0 - i <= k, b = W.bid[t] - 1;
    if (!ramp) {
      if (W.lev[t] && W.lev[t] !== kind) { out.err = 'A ' + (kind === 1 ? 'tunnel runs under here' : 'flyover stands here') + '. Only one can use a plot'; return out; } if (W.ramp[t]) { out.err = 'Another ramp is in the way'; return out; }
      if (kind === 1) { if (W.kind[t] === 3) { out.err = 'Not over the lake'; return out; } if (W.met[t] === 2) { out.err = 'A metro station is in the way'; return out; } if (W.xing[t]) { out.err = 'The rail overbridge is in the way'; return out; } }
    }
    if ((kind === 1 || ramp) && b >= 0 && !canGo(out, seen, b)) return out;
    if (!deck(t)) out.cost += price * (ramp ? 1.4 : 1) * (W.wet(t) ? 1.8 : 1) * (R.g && i && i < n ? U.clamp(pieceLen(P, g, i), .5, 1.1) : diagOf(P) ? .75 : 1);
    if (ramp && W.road[t] && W.road[t] < 3) out.cost += PRICE[3] - PRICE[W.road[t]] * .5;
  }
  for (const [a, b] of [[0, i0], [j0, n]]) if (a >= 0 && b <= n && a <= b) { const s = W.planRoad({ P: P.slice(a, b + 1), g: R.g ? g.slice(a, b) : null, L: null }, cls, { seen, paid }); if (s.err) { out.err = /tracks/.test(s.err) ? 'Start and end it clear of the railway line' : s.err; return out; } out.cost += s.cost; for (const q of s.demo) out.demo.push(q); }
  if (R.g && kind === 1) planEdge(out, R.L, DECKW + .03, new Set(P), seen);
  const near = L => L.some(t => W.road[t] || [0, 1, 2, 3].some(d => { const q = W.nbr(t, d); return q >= 0 && W.road[q] && !W.rail[q]; })); out.loose = (i0 >= 0 && !near(P.slice(0, i0 + 1)) ? 1 : 0) + (j0 <= n && !near(P.slice(j0)) ? 1 : 0);
  out.cost = Math.round(out.cost / 1000) * 1000; out.len = j0 - i0 - 1;
  return out;
};
W.buildFly = plan => {
  const { P, g, kind, i0, j0, cls, one } = plan, n = P.length - 1, k = kind === 1 ? 2 : 1;
  for (const b of plan.demo) if (W.bt[b]) W.wipeB(b);
  for (const [a, b] of [[0, i0], [j0, n]]) if (a >= 0 && b <= n && a <= b) W.buildRoad({ P: P.slice(a, b + 1), g: b > a ? g.slice(a, b) : null, demo: [], one }, cls);
  const node = i => i <= i0 || i >= j0 ? P[i] : P[i] + T, lo = Math.max(0, i0), hi = Math.min(n, j0);
  for (let i = Math.max(0, i0 + 1); i <= Math.min(n, j0 - 1); i++) {
    const t = P[i]; rec(t); if (W.lev[t] === kind && !W.ramp[t]) continue; W.lev[t] = kind; W.road[t + T] = 3; W.rm[t + T] = 0; W.no[t + T] = 0;
    if (i - i0 <= k) W.ramp[t] = 1 + side(t, P[i - 1]) + (i - i0 === 1 ? 0 : 4); else if (j0 - i <= k) W.ramp[t] = 1 + side(t, P[i + 1]) + (j0 - i === 1 ? 0 : 4);
    if (kind === 1 || W.ramp[t]) { W.zone[t] = 0; W.tree[t] = 0; } if (W.ramp[t] && W.road[t]) W.road[t] = 3; W.touchT(t, 2);
  }
  W.rev.road++;
  for (let i = lo; i < hi; i++) {
    const a = node(i), b = node(i + 1), d = side(P[i], P[i + 1]), e = d ^ 2; let q = g[i];
    if (a < T && W.rm[a] >> d & 1) setEdge(a, d); if (b < T && W.rm[b] >> e & 1) setEdge(b, e);
    if (a >= T && b >= T && W.road[P[i]] && W.road[P[i + 1]] && W.rm[P[i]] >> d & 1) { const h = W.tangent(W.rm, P[i], d); q = [W.sl[P[i] * 4 + d], W.an[P[i] * 4 + d] || code(h[0], h[1])]; }      // stay right above the road below
    link(a, b, d, q[0], q[1]); if (one) oneWay(a, b, d, 1);
  }
  W.rev.road++; W.reaccess(); clearEdges();
};
/* Take down a whole flyover or tunnel, from ramp to ramp, or up to the next junction on it */
W.cutUp = t => {
  const kind = W.lev[t]; if (!kind) return; const L = [t], seen = new Set(L), many = a => W.deg(W.rm[a + T]) > 2;
  if (!many(t)) for (let i = 0; i < L.length; i++) { const a = L[i]; for (let d = 0; d < 4; d++) { if (!(W.rm[a + T] >> d & 1) || low(a) === d) continue; const q = W.nbr(a, d); if (q < 0 || seen.has(q) || W.lev[q] !== kind || !(W.rm[q + T] >> (d ^ 2) & 1) || many(q)) continue; seen.add(q); L.push(q); } }
  for (const a of L) {
    rec(a); for (let d = 0; d < 4; d++) if (W.rm[a + T] >> d & 1) { const q = W.nbr(a, d), e = d ^ 2; if (q < 0) continue; rec(q); if (low(a) === d) { W.no[q] &= ~(1 << e + 4); if (!(W.road[a] && W.rm[a] >> d & 1)) W.rm[q] &= ~(1 << e); } else { W.rm[q + T] &= ~(1 << e); W.no[q + T] &= ~(1 << e); } W.touchT(q, 2); }
  }
  for (const a of L) { W.road[a + T] = 0; W.rm[a + T] = 0; W.no[a + T] = 0; W.lev[a] = 0; W.ramp[a] = 0; W.sl.fill(0, (a + T) * 4, (a + T) * 4 + 4); W.an.fill(0, (a + T) * 4, (a + T) * 4 + 4); W.touchT(a, 2); }
  W.rev.road++; return L.length;
};

/* ---------- Changing roads that are already there ---------- */
/* The stretch of road around plot t, from junction to junction */
W.stretch = t => {
  if (!W.road[t]) return []; if (W.deg(W.rm[t]) > 2) return [t]; const c = W.road[t];
  const go = d0 => { const o = []; let a = t, d = d0; for (let i = 0; i < 400; i++) { const q = W.nbr(a, d); if (q < 0 || !W.road[q] || !(W.rm[q] >> (d ^ 2) & 1) || q === t) break; o.push(q); if (W.deg(W.rm[q]) !== 2 || W.road[q] !== c) break; let e = -1; for (let k = 0; k < 4; k++) if (W.rm[q] >> k & 1 && k !== (d ^ 2)) e = k; if (e < 0) break; a = q; d = e; } return o; };
  const S = []; for (let d = 0; d < 4; d++) if (W.rm[t] >> d & 1) S.push(d); const a = S.length > 0 ? go(S[0]) : [], b = S.length > 1 ? go(S[1]) : []; return a.reverse().concat([t], b);
};
/* The same stretch in the direction traffic runs, or null when it runs both ways */
W.along = (L, t) => { const o = W.oneOut(t), i = L.indexOf(t); if (o < 0 || i < 0 || L.length < 2) return null; return (i + 1 < L.length ? side(t, L[i + 1]) === o : side(t, L[i - 1]) !== o) ? L : L.slice().reverse(); };
/* C: plots in order. whole: C came from a tap, so the junctions at its ends keep their own width */
W.planChange = (C, cls, opt) => {
  C = C.filter(t => W.road[t]); const o = opt || {}, out = { P: C, cls, one: o.one || 0, whole: o.whole, cost: 0, demo: [], err: '', change: 1 }; if (!C.length) { out.err = 'Slide along a road that is already there'; return out; }
  out.to = C.map((t, i) => { const m = W.rm[t], J = W.deg(m) > 2; if (W.ramp[t]) return 3; if (J || (o.whole && (i === 0 || i === C.length - 1) && C.length > 1 && W.road[t] !== W.road[C[C.length >> 1]])) { let k = J ? cls : W.road[t]; if (J) for (let d = 0; d < 4; d++) if (m >> d & 1) { const q = W.nbr(t, d); if (q >= 0 && !C.includes(q)) k = Math.max(k, W.road[q]); } return k; } return cls; });
  C.forEach((t, i) => { const a = W.road[t], b = out.to[i]; if (W.wet(t) && b < 2) out.err = 'A gali cannot bridge the river'; if (b > a) out.cost += (PRICE[b] - PRICE[a] * .5) * (W.wet(t) ? 8 : 1); else out.cost += b < a ? 800 : 200; });
  if (cls === 3) { const seen = new Set(), on = new Set(C); for (const t of C) if (bent(t)) { const s = []; for (let d = 0; d < 4; d++) if (W.rm[t] >> d & 1) s.push(d); if (s.length !== 2) continue; const L = []; for (let i = 0; i <= 4; i++) { W.curve(W.rm, t, s[0], s[1], i / 4, c5); L.push([c5[0], c5[2]]); } if (!planEdge(out, L, HALF[3], on, seen)) return out; } }
  return out;
};
W.applyChange = plan => {
  const C = plan.P; for (const b of plan.demo) if (W.bt[b]) W.wipeB(b);
  C.forEach((t, i) => { rec(t); W.road[t] = plan.to[i]; if (plan.to[i] < 2) W.stop[t] = 0; W.touchT(t, 2); });
  if (plan.one !== 0) for (let i = 1; i < C.length; i++) { const d = side(C[i - 1], C[i]); if (Math.abs(C[i] - C[i - 1]) !== 1 && Math.abs(C[i] - C[i - 1]) !== N || !(W.rm[C[i - 1]] >> d & 1)) continue; if (plan.one > 0) oneWay(C[i - 1], C[i], d, 1); else oneWay(C[i - 1], C[i], d, 0); }
  W.rev.road++; W.reaccess(); clearEdges();
};
/* Street grid inside a rectangle: long blocks, four plots deep, so every house gets a road */
W.gridPlan = (x0, z0, x1, z1) => {
  const a = Math.min(x0, x1), b = Math.max(x0, x1), c = Math.min(z0, z1), d = Math.max(z0, z1), w = b - a, h = d - c, L = [], wide = w >= h, cut = (s, n) => { const k = Math.max(1, Math.round(s / n)), o = []; for (let i = 0; i <= k; i++) o.push(Math.round(s * i / k)); return [...new Set(o)]; };
  if (w < 2 && h < 2) return [W.line(a, c, b, d)]; if (w < 2) return [W.line(a, c, a, d)]; if (h < 2) return [W.line(a, c, b, c)];
  for (const i of cut(w, wide ? 9 : 5)) L.push(W.line(a + i, c, a + i, d)); for (const j of cut(h, wide ? 5 : 9)) L.push(W.line(a, c + j, b, c + j)); return L;
};
})();
