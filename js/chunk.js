'use strict';
/* Nagar: turns a 16x16 patch of the world into triangles, near (D=1) or far (D=0). */
(function () {
const G = globalThis.G, { U, D, W, X } = G, N = D.N, N1 = N + 1, M = X.MAT, FH = X.FH, DX = D.DX, DZ = D.DZ;
const p5 = [0, 0, 0, 0, 0];
let ox = 0, oz = 0;
const HALF = [0, .2, .3, .405], WALK = [0, .245, .42, .5];
X.HALF = HALF;

/* A ribbon along the road from side a to side b of plot t */
function strip(g, mask, t, a, b, hw, dy, col, mat, n, rail, s0 = 0, s1 = 1, side = 0) {
  let pl = 0, pr = 0;
  for (let i = 0; i <= n; i++) {
    const s = s0 + (s1 - s0) * i / n; W.curve(mask, t, a, b, s, p5, rail);
    const x = p5[0] - ox, y = p5[1] + dy, z = p5[2] - oz, rx = -p5[4], rz = p5[3], v = b < 0 ? s * .5 : s;
    const l = g.v(x + rx * (side - hw), y, z + rz * (side - hw), 0, 1, 0, col, 1, mat, side - hw, v), r = g.v(x + rx * (side + hw), y, z + rz * (side + hw), 0, 1, 0, col, 1, mat, side + hw, v);
    if (i) g.q(pl, pr, r, l); pl = l; pr = r;
  }
}
/* Side faces of a raised road: from the edge down by `drop`, or to the ground when drop is 0 */
function skirt(g, mask, t, a, b, hw, up, drop, col, mat, n, rail, s0 = 0, s1 = 1) {
  for (const q of [-1, 1]) {
    let p0 = 0, p1 = 0;
    for (let i = 0; i <= n; i++) {
      const s = s0 + (s1 - s0) * i / n; W.curve(mask, t, a, b, s, p5, rail); const wx = p5[0] - p5[4] * hw * q, wz = p5[2] + p5[3] * hw * q, y1 = p5[1] + up, y0 = drop ? y1 - drop : Math.min(y1, W.H(wx, wz) - .02), nx = -p5[4] * q, nz = p5[3] * q;
      const A = g.v(wx - ox, y0, wz - oz, nx, 0, nz, col, .75, mat, s * 4, 0), B = g.v(wx - ox, y1, wz - oz, nx, 0, nz, col, 1, mat, s * 4, (y1 - y0) / FH);
      if (i) { if (q < 0) g.q(p0, A, B, p1); else g.q(A, p0, p1, B); } p0 = A; p1 = B;
    }
  }
}
const FOOT = [0, 0xB9A98C, 0xC6BDAC, 0xCBC3B4], TAR = [0, 0x9C8E78, 0x5B5D60, 0x515457];

function road(g, t, D1) {
  const m = W.rm[t], c = W.road[t], dg = W.deg(m), wet = W.wet(t), up = W.xing[t] === 1, x = t % N, z = t / N | 0;
  g.tag(x, z, U.h2(x, z), c | (dg > 2 ? 8 : 0));
  const rampy = d => { const n = W.nbr(t, d); return n >= 0 && W.xing[n] === 1; }, dirs = []; for (let d = 0; d < 4; d++) if (m >> d & 1) dirs.push(d);
  const lane = (a, b, n) => {
    let hw = WALK[c];
    strip(g, W.rm, t, a, b, hw, .0105, FOOT[c], M.PAVE, n); strip(g, W.rm, t, a, b, HALF[c], .0165, TAR[c], M.ROAD, n); const keep = g.fl; g.fl = 0;
    const high = up || (a >= 0 && rampy(a)) || (b >= 0 && rampy(b));
    if (wet || high) {
      skirt(g, W.rm, t, a, b, hw, .02, wet ? .1 : 0, wet ? 0xB6B0A4 : 0xB79A7C, wet ? 0 : M.BRICK, n);
      if (D1) { for (const q of [-1, 1]) for (const f of [1, -1]) rib(g, t, a, b, (hw - .012) * q, .02, .1, f * q, 0xE2DCCB, n); }
    }
    g.fl = keep;
  };
  if (dg === 2) { const [a, b] = dirs, st = ((a ^ b) & 1) === 0 && Math.abs(W.tangent(W.rm, t, a)[0] * DX[a] + W.tangent(W.rm, t, a)[1] * DZ[a]) > .999 && Math.abs(W.tangent(W.rm, t, b)[0] * DX[b] + W.tangent(W.rm, t, b)[1] * DZ[b]) > .999; lane(a, b, st ? 1 : D1 ? 5 : 3); }
  else { const th = W.through(W.rm, t), cor = th && ((th[0] ^ th[1]) & 1); g.fl |= 8; for (const d of dirs) if (!cor || !th.includes(d)) lane(d, -1, Math.abs(W.tangent(W.rm, t, d)[0] * DX[d] + W.tangent(W.rm, t, d)[1] * DZ[d]) > .999 ? 1 : 3); disc(g, t, WALK[c], .0085, FOOT[c], M.PAVE); disc(g, t, HALF[c], .0185, TAR[c], M.ROAD); if (cor) { g.fl |= 32; strip(g, W.rm, t, th[0], th[1], WALK[c], .009, FOOT[c], M.PAVE, 5); strip(g, W.rm, t, th[0], th[1], HALF[c], .0195, TAR[c], M.ROAD, 5); } }
  g.fl = 0;
  if (wet) { const y = dg === 2 ? (W.curve(W.rm, t, dirs[0], dirs[1], .5, p5), p5[1]) : W.DECK, b = W.H(x + .5, z + .5) - .1; if (y - b > .25) { const q = dg === 2 ? [p5[0], p5[2], Math.atan2(p5[3], p5[4])] : [x + .5, z + .5, 0]; g.at(q[0] - ox, 0, q[1] - oz, 0); g.turn(q[2]); g.box(0, b, 0, WALK[c] * 1.8, y - b - .02, .13, 0xB6B0A4, 0, .6); g.at(0, 0, 0, 0); } }
  if (!D1) return;
  /* street furniture */
  const y0 = W.H(x + .5, z + .5);
  if (W.junc[t] === 2 && dg > 2) { g.at(x + .5 - ox, y0, z + .5 - oz, 0); g.cyl(0, .015, 0, .15, .15, .035, 12, 0xE8C22E, 0, 1, 1, 0x7FAA4C); g.lathe(0, .05, 0, [[.05, 0], [.035, .06], [.03, .2], [.05, .22], [0, .3]], 8, 0xEDE4D0); for (let i = 0; i < 5; i++) g.leaf(Math.cos(i * 1.26) * .1, .045, Math.sin(i * 1.26) * .1, .03, .05, 0xD9506B, i, 2, 5, 2); g.at(0, 0, 0, 0); }
  if (W.junc[t] === 1 && dg > 2) { for (const d of dirs) { const px = x + .5 + DX[d] * .4 - DZ[d] * .4, pz = z + .5 + DZ[d] * .4 + DX[d] * .4; g.at(px - ox, y0, pz - oz, 0); g.box(0, 0, 0, .018, .34, .018, 0x3E4448); g.box(0, .3, 0, .045, .11, .045, 0x22272A); g.box(0, .375, 0, .05, .022, .05, 0xE0403A, M.LAMP); g.box(0, .345, 0, .05, .018, .05, 0xF0B428, M.LAMP); g.box(0, .315, 0, .05, .018, .05, 0x3FBF6A, M.LAMP); } g.at(0, 0, 0, 0); }
  if (c > 1 && dg === 2 && !up && !W.rail[t]) {
    W.curve(W.rm, t, dirs[0], dirs[1], .5, p5); const [cx, cy, cz, dx, dz] = p5, a = Math.atan2(dx, dz), odd = (x + z) & 1;
    g.at(cx - ox, cy, cz - oz, 0); g.turn(a);
    if (c === 3) { g.box(0, .017, 0, .035, .03, .62, 0xE8C22E, 0, 1, 0x86A050); if (odd && !W.met[t]) { g.box(0, .04, 0, .016, .55, .016, 0x4A5258); g.box(0, .58, 0, .34, .014, .016, 0x4A5258); g.box(-.15, .565, 0, .07, .016, .034, 0xFFE2A8, M.LAMP); g.box(.15, .565, 0, .07, .016, .034, 0xFFE2A8, M.LAMP); for (const q of [-.15, .15]) g.lamps.push([g.ox + q * g.c, g.oy + .56, g.oz - q * g.s]); } else if (!wet && (x * 3 + z) % 3 === 0) { X.tree(g, .455, 0, .2, .5, x * 7 + z, 1, 1); X.tree(g, -.455, 0, -.2, .5, x * 5 + z, 1, 1); } }
    else if (odd) { g.box(.385, .01, 0, .014, .46, .014, 0x4A5258); g.box(.33, .46, 0, .12, .012, .014, 0x4A5258); g.box(.29, .447, 0, .05, .014, .03, 0xFFE2A8, M.LAMP); g.lamps.push([g.ox + .29 * g.c, g.oy + .44, g.oz - .29 * g.s]); }
    if (W.stop[t]) { for (const q of [1, -1]) { g.box(.46 * q, .01, 0, .012, .2, .3, 0x2F7F86, 0, .9); g.box(.4 * q, .2, 0, .15, .014, .36, 0x2F7F86); g.box(.42 * q, .05, 0, .05, .012, .24, 0x8A6242); g.box(.4 * q, .01, .22, .012, .3, .012, 0x4A5258); g.box(.4 * q, .27, .22, .07, .07, .012, 0xE2842B); } }
    g.at(0, 0, 0, 0);
  }
  if (W.rail[t] && !up) { const ns = W.lm[t] === 5; for (const q of [-1, 1]) { g.at(x + .5 + (ns ? .36 * q : .44 * q) - ox, y0, z + .5 + (ns ? .44 * q : .36 * q) - oz, 0); g.box(0, 0, 0, .05, .13, .05, 0xE8E2D4, 0, .9, 0xC2322C); } g.at(0, 0, 0, 0); }
}
/* A thin upright strip along a road: parapets and floodwalls */
function rib(g, t, a, b, off, y0, y1, face, col, n) {
  let p0 = 0, p1 = 0; const q = face;
  for (let i = 0; i <= n; i++) { W.curve(W.rm, t, a, b, i / n, p5); const x = p5[0] - p5[4] * off - ox, z = p5[2] + p5[3] * off - oz, nx = -p5[4] * q, nz = p5[3] * q, A = g.v(x, p5[1] + y0, z, nx, 0, nz, col, .85, 0, 0, 0), B = g.v(x, p5[1] + y1, z, nx, 0, nz, col, 1, 0, 0, 0); if (i) { if (q < 0) g.q(p0, A, B, p1); else g.q(A, p0, p1, B); } p0 = A; p1 = B; }
}
function disc(g, t, r, dy, col, mat) {
  const x = (t % N) + .5, z = (t / N | 0) + .5, y = (W.wet(t) ? W.DECK : W.H(x, z)) + dy, c = g.v(x - ox, y, z - oz, 0, 1, 0, col, 1, mat, 0, .5), e = g.nv, n = 12;
  for (let i = 0; i <= n; i++) { const a = i / n * 6.28319; g.v(x + Math.cos(a) * r - ox, y, z + Math.sin(a) * r - oz, 0, 1, 0, col, 1, mat, 0, .5); }
  for (let i = 0; i < n; i++) g.tri(c, e + i + 1, e + i);
}
function rails(g, t, D1) {
  const m = W.lm[t], dirs = [], x = t % N, z = t / N | 0, wet = W.wet(t); for (let d = 0; d < 4; d++) if (m >> d & 1) dirs.push(d); g.tag(x, z, U.h2(x, z), W.road[t] ? 1 : 0);
  const go = (a, b, n) => { strip(g, W.lm, t, a, b, .2, W.road[t] && !W.xing[t] ? .021 : .02, 0x8F8577, M.RAIL, n, true); if (wet) skirt(g, W.lm, t, a, b, .2, .02, .14, 0x7E4A3C, 0, n, true); };
  if (dirs.length === 2) go(dirs[0], dirs[1], ((dirs[0] ^ dirs[1]) & 1) === 0 ? 2 : 5); else if (dirs.length === 1) { const d = dirs[0]; go(d, -1, 1); } else { go(3, 1, 2); for (const d of dirs) if (d !== 1 && d !== 3) go(d, -1, 3); }
  if (wet && D1) { const b = W.H(x + .5, z + .5) - .1; if (W.DECK - b > .25 && dirs.length > 1) { W.curve(W.lm, t, dirs[0], dirs[1], .5, p5, true); g.at(p5[0] - ox, 0, p5[2] - oz, 0); g.turn(Math.atan2(p5[3], p5[4])); g.box(0, b, 0, .24, W.DECK - b - .1, .24, 0xA86A52, M.BRICK, .6); g.at(0, 0, 0, 0); } }
}
function metro(g, t, D1) {
  const m = W.mm[t], dirs = [], x = t % N, z = t / N | 0; for (let d = 0; d < 4; d++) if (m >> d & 1) dirs.push(d); g.tag(x, z, U.h2(x, z), 0);
  const Y = X.METY, go = (a, b, n) => { strip(g, W.mm, t, a, b, .17, Y, 0xCDC9BE, M.RAIL, n, true); strip(g, W.mm, t, a, b, .025, Y + .035, 0xCDC9BE, 0, n, true, 0, 1, .185); strip(g, W.mm, t, a, b, .025, Y + .035, 0xCDC9BE, 0, n, true, 0, 1, -.185); skirt(g, W.mm, t, a, b, .21, Y + .035, .14, 0xD6D2C6, 0, n, true); };
  if (dirs.length === 2) go(dirs[0], dirs[1], ((dirs[0] ^ dirs[1]) & 1) === 0 ? 2 : 5); else if (dirs.length === 1) go(dirs[0], -1, 1); else if (!dirs.length) { g.at(x + .5 - ox, W.H(x + .5, z + .5), z + .5 - oz, 0); g.box(0, Y - .1, 0, .42, .12, .42, 0xD6D2C6); g.at(0, 0, 0, 0); } else for (const d of dirs) go(d, -1, 2);
  const wet = W.wet(t), y0 = Math.min(W.H(x + .5, z + .5), 9), base = wet ? W.DECK : y0; if (dirs.length === 2) { W.curve(W.mm, t, dirs[0], dirs[1], .5, p5, true); g.at(p5[0] - ox, 0, p5[2] - oz, 0); g.turn(Math.atan2(p5[3], p5[4])); } else g.at(x + .5 - ox, 0, z + .5 - oz, 0);
  g.cyl(0, wet ? y0 - .1 : y0, 0, .055, .05, base + Y - .2 - (wet ? y0 - .1 : y0), D1 ? 8 : 4, 0xC4BFB3, 0, 0, .7); if (D1) g.box(0, base + Y - .22, 0, .3, .09, .16, 0xCDC9BE);
  if (W.met[t] === 2) {
    const ns = dirs.length ? !(dirs[0] & 1) : 0; g.at(x + .5 - ox, base, z + .5 - oz, ns ? 0 : 1);
    for (const q of [-1, 1]) { g.box(q * .33, Y - .06, 0, .24, .14, .98, 0xE2DDD0); g.box(q * .44, Y + .08, 0, .012, .2, .98, 0x8FB8C4, M.GLASS); g.box(q * .33, Y - .6, .3, .16, .54, .2, 0xD6D2C6); g.box(q * .38, 0, .3, .1, Y - .6, .12, 0xC4BFB3); }
    const n = D1 ? 6 : 3; let a = 0, b = 0; for (let i = 0; i <= n; i++) { const th = i / n * 3.14159, px = -Math.cos(th) * .47, py = Y + .28 + Math.sin(th) * .2, A = g.v(px, py, .5, -Math.cos(th), Math.sin(th), 0, 0x2F7FB5, 1, 0, 0, 0), B = g.v(px, py, -.5, -Math.cos(th), Math.sin(th), 0, 0x2F7FB5, 1, 0, 0, 0); if (i) g.q(a, A, B, b); a = A; b = B; }
    if (D1) { for (const q of [-1, 1]) for (const e of [-.4, 0, .4]) g.box(q * .44, Y + .08, e, .02, .22, .02, 0xE8E2D4); X.sign(g, 0, Y - .02, .5, .3, .08, 2); }
  }
  g.at(0, 0, 0, 0);
}
X.METY = 1.12;

const PLOT = [0, 0xC8B38C, 0xBDB4A2, 0xA89B85];
X.chunk = (cx, cz, D1, g) => {
  g.reset(); ox = cx * 16; oz = cz * 16; g.at(0, 0, 0, 0); const HC = W.HC, SD = W.SD;
  for (let z = oz; z < oz + 16; z++) for (let x = ox; x < ox + 16; x++) {
    const t = z * N + x, k = z * N1 + x, a = HC[k], b = HC[k + 1], c = HC[k + N1], d = HC[k + N1 + 1];
    if (Math.max(a, b, c, d) > -.83) {
      const K = W.kind[t], bi = W.bid[t] - 1; let mat = M.FIELD, col = 0x9BA35A;
      if (K === 1 || K === 2) { if (W.wall[t]) { mat = M.GHAT; col = W.wall[t] === 2 ? 0xD9A886 : 0xA8A294; } else { mat = M.SAND; col = 0xD6C49A; } }
      else if (K === 3) { mat = M.PAVE; col = 0xC4B79C; }
      else if (bi >= 0) { mat = M.PAVE; col = PLOT[Math.min(3, W.zone[t] || 2)]; }
            g.tag(x, z, U.h2(x, z), W.wall[t]);
      const nv = (i, j, h, sd) => { const p = j * N1 + i, hx = HC[Math.min(p + 1, HC.length - 1)] - HC[Math.max(p - 1, 0)], hz = HC[Math.min(p + N1, HC.length - 1)] - HC[Math.max(p - N1, 0)], l = Math.hypot(hx, 2, hz); return g.v(i - ox, h, j - oz, -hx / l, 2 / l, -hz / l, col, 1, mat, U.clamp(sd, -20, 60), 0); };
      const A = nv(x, z + 1, c, SD[k + N1]), B = nv(x + 1, z + 1, d, SD[k + N1 + 1]), C = nv(x + 1, z, b, SD[k + 1]), E = nv(x, z, a, SD[k]);
      if (Math.abs(a - d) > Math.abs(b - c)) { g.tri(A, B, C); g.tri(A, C, E); } else { g.tri(A, B, E); g.tri(B, C, E); }
    }
    if (W.wall[t]) bank(g, t, x, z, D1);
    if (W.road[t]) road(g, t, D1);
    if (W.rail[t]) rails(g, t, D1);
    if (W.met[t]) metro(g, t, D1);
    const n = W.tree[t];
    if (n && !W.bid[t] && !W.road[t]) { g.tag(x, z, U.h2(x, z), 0); const h = W.H(x + .5, z + .5); g.at(x + .5 - ox, h, z + .5 - oz, 0); for (let i = 0; i < n; i++) { const s = U.h2(x * 3 + i, z * 5 + 1), r = n === 1 ? .22 : .32, an = i / n * 6.283 + (s & 63) * .1; X.tree(g, Math.cos(an) * r * (n > 1 ? 1 : .6), 0, Math.sin(an) * r * (n > 1 ? 1 : .6), .85 + (s >> 8 & 7) * .07, s, D1); } g.at(0, 0, 0, 0); }
  }
  for (let b = 0; b < W.nb; b++) {
    const ty = W.bt[b]; if (!ty) continue; const x = W.bx[b], z = W.bz[b]; if ((x >> 4) !== cx || (z >> 4) !== cz) continue;
    const w = W.bw[b], h = W.bh[b], st = W.bs[b], sd = W.bd[b], mx = x + w / 2, mz = z + h / 2;
    g.tag(x, z, sd & 255, (st === 2 ? 1 : 0) | (st === 3 || st === 4 ? 2 : 0) | (st === 0 ? 4 : 0));
    g.at(mx - ox, W.H(mx, mz), mz - oz, 2 - W.br[b] & 3); const rot = W.br[b]; if (rot & 1) { g.c = 0; g.s = rot === 1 ? 1 : -1; } else { g.s = 0; g.c = rot === 2 ? 1 : -1; }
    X.building(g, ty, W.bl[b], sd, D1, st, W.bp[b], rot & 1 ? h : w, rot & 1 ? w : h);
  }
  g.at(0, 0, 0, 0);
  return g;
};
/* Floodwall and ghat furniture along the river's edge */
function bank(g, t, x, z, D1) {
  const S = W.SD, k = z * N1 + x, v = [S[k], S[k + 1], S[k + N1 + 1], S[k + N1]], P = [[x, z], [x + 1, z], [x + 1, z + 1], [x, z + 1]], L = W.wall[t] === 1 ? .95 : 1.05, Q = [];
  for (let i = 0; i < 4; i++) { const a = v[i], b = v[(i + 1) & 3]; if ((a < L) !== (b < L)) { const f = (L - a) / (b - a), p = P[i], q = P[(i + 1) & 3]; Q.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]); } }
  g.tag(x, z, U.h2(x, z), 0);
  if (Q.length >= 2 && W.wall[t] === 1) { const [a, b] = Q, l = Math.hypot(b[0] - a[0], b[1] - a[1]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; g.at(mx - ox, W.H(mx, mz), mz - oz, 0); g.turn(Math.atan2(-(b[1] - a[1]), b[0] - a[0])); g.box(0, -.06, 0, l + .04, .36, .09, 0xB9AF9C, M.BRICK, .7, 0xD9D2C0); g.at(0, 0, 0, 0); }
  if (W.wall[t] === 2 && Q.length >= 2 && D1) {
    const s = U.h2(x, z), [a, b] = Q, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; g.at(mx - ox, W.H(mx, mz), mz - oz, 0); const U1 = [0xE2433A, 0xF0B428, 0xE8842B, 0x2F8F8A];
    if (s % 4 === 0) { g.cyl(0, 0, 0, .1, .1, .05, 8, 0xE9DFC9); for (let i = 0; i < 4; i++) g.cyl(Math.cos(i * 1.57 + .7) * .08, .05, Math.sin(i * 1.57 + .7) * .08, .01, .01, .14, 4, 0xF0E4CC, 0, 0); X.onion(g, 0, .19, 0, .1, 0xE8A24A, 1); }
    else if (s % 4 === 1) { g.cyl(.05, 0, 0, .007, .007, .22, 4, 0x8A6242, 0, 0); g.lathe(.05, .19, 0, [[.19, 0], [.09, .06], [0, .08]], 8, U1[s >> 3 & 3], M.AWN, .95); }
    else for (let i = 0; i < 3; i++) X.personM(g, (U.h01(s, i) - .5) * .5, (U.h01(s, i + 5) - .5) * .4, s >> i);
    g.at(0, 0, 0, 0);
  }
}
})();
