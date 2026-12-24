'use strict';
/* Nagar: every shape in the city is made here from code. Units: 1 = one plot, FH = one floor. */
(function () {
const G = globalThis.G, { U, D } = G;
const X = G.X = {};
const FH = X.FH = .27;
const M = X.MAT = { PLAIN: 0, WALL: 1, SHOP: 2, SIGN: 3, GLASS: 4, BRICK: 5, TIN: 6, LEAF: 7, ROAD: 8, PAVE: 9, FIELD: 10, LAMP: 11, SOLAR: 12, FEST: 13, BALC: 14, RAIL: 15, CLOCK: 16, AWN: 17, SAND: 18, LAWN: 19, FLOWER: 20, GHAT: 21, POOL: 22, NEON: 23, ARCH: 24 };

/* ---------- Geometry builder: 24 bytes a vertex ---------- */
class Geo {
  constructor(n = 4096) { this.cap = n; this.ab = new ArrayBuffer(n * 24); this.view(); this.ix = new Uint32Array(n * 2); this.nv = 0; this.ni = 0; this.at(0, 0, 0, 0); this.tag(0, 0, 0, 0); this.smoke = []; this.lamps = []; }
  view() { this.i16 = new Int16Array(this.ab); this.i8 = new Int8Array(this.ab); this.u8 = new Uint8Array(this.ab); }
  reset() { this.nv = 0; this.ni = 0; this.smoke = []; this.lamps = []; }
  at(x, y, z, r) { this.ox = x; this.oy = y; this.oz = z; this.c = [1, 0, -1, 0][r & 3]; this.s = [0, 1, 0, -1][r & 3]; }
  turn(a) { this.c = Math.cos(a); this.s = Math.sin(a); }
  tag(x, z, sd, fl) { this.tx = x; this.tz = z; this.sd = sd & 255; this.fl = fl; }
  v(x, y, z, nx, ny, nz, col, k, mat, u, v, sw) {
    if (this.nv >= this.cap) { const o = new Uint8Array(this.ab); this.cap *= 2; this.ab = new ArrayBuffer(this.cap * 24); this.view(); this.u8.set(o); }
    const c = this.c, s = this.s, o = this.nv * 24, h = o >> 1;
    this.i16[h] = (this.ox + x * c + z * s) * 1024; this.i16[h + 1] = (this.oy + y) * 1024; this.i16[h + 2] = (this.oz - x * s + z * c) * 1024; this.i16[h + 3] = this.oy * 1024;
    this.i8[o + 8] = (nx * c + nz * s) * 127; this.i8[o + 9] = ny * 127; this.i8[o + 10] = (nz * c - nx * s) * 127; this.i8[o + 11] = (sw || 0) * 127;
    const r = (col >> 16 & 255) * k, g = (col >> 8 & 255) * k, b = (col & 255) * k;
    this.u8[o + 12] = r > 255 ? 255 : r; this.u8[o + 13] = g > 255 ? 255 : g; this.u8[o + 14] = b > 255 ? 255 : b; this.u8[o + 15] = mat;
    this.i16[h + 8] = u * 256; this.i16[h + 9] = v * 256;
    this.u8[o + 20] = this.tx; this.u8[o + 21] = this.tz; this.u8[o + 22] = this.sd; this.u8[o + 23] = this.fl;
    return this.nv++;
  }
  tri(a, b, c) { if (this.ni + 6 > this.ix.length) { const o = this.ix; this.ix = new Uint32Array(o.length * 2); this.ix.set(o); } this.ix[this.ni++] = a; this.ix[this.ni++] = b; this.ix[this.ni++] = c; }
  q(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  /* upright panel, left to right as seen from outside */
  side(x0, z0, x1, z1, y0, y1, nx, nz, col, mat, kb, kt, u0, u1, v0, v1) {
    this.q(this.v(x0, y0, z0, nx, 0, nz, col, kb, mat, u0, v0), this.v(x1, y0, z1, nx, 0, nz, col, kb, mat, u1, v0), this.v(x1, y1, z1, nx, 0, nz, col, kt, mat, u1, v1), this.v(x0, y1, z0, nx, 0, nz, col, kt, mat, u0, v1));
  }
  flat(x0, z0, x1, z1, y, col, mat = 0, k = 1, u0 = x0, v0 = z0, u1 = x1, v1 = z1) {
    this.q(this.v(x0, y, z1, 0, 1, 0, col, k, mat, u0, v1), this.v(x1, y, z1, 0, 1, 0, col, k, mat, u1, v1), this.v(x1, y, z0, 0, 1, 0, col, k, mat, u1, v0), this.v(x0, y, z0, 0, 1, 0, col, k, mat, u0, v0));
  }
  box(x, y, z, w, h, d, col, mat = 0, kb = .8, top) {
    const a = w / 2, b = d / 2, t = y + h, c = top === undefined ? col : top;
    this.side(x - a, z + b, x + a, z + b, y, t, 0, 1, col, mat, kb, 1, 0, w, 0, h); this.side(x + a, z + b, x + a, z - b, y, t, 1, 0, col, mat, kb, 1, 0, d, 0, h);
    this.side(x + a, z - b, x - a, z - b, y, t, 0, -1, col, mat, kb, 1, 0, w, 0, h); this.side(x - a, z - b, x - a, z + b, y, t, -1, 0, col, mat, kb, 1, 0, d, 0, h);
    if (c >= 0) this.flat(x - a, z - b, x + a, z + b, t, c, mat === M.BRICK || mat === M.WALL ? 0 : mat);
  }
  /* four walls with window coordinates: u counts windows, v counts floors */
  wall(x, y, z, w, h, d, col, mat, ww = .27, kb = .72, mats) {
    const a = w / 2, b = d / 2, t = y + h, nu = Math.max(1, Math.round(w / ww)), nd = Math.max(1, Math.round(d / ww)), v = h / FH, m = mats || [mat, mat, mat, mat];
    this.side(x - a, z + b, x + a, z + b, y, t, 0, 1, col, m[0], kb, 1, 0, nu, 0, v); this.side(x + a, z + b, x + a, z - b, y, t, 1, 0, col, m[1], kb, 1, 20, 20 + nd, 0, v);
    this.side(x + a, z - b, x - a, z - b, y, t, 0, -1, col, m[2], kb, 1, 40, 40 + nu, 0, v); this.side(x - a, z - b, x - a, z + b, y, t, -1, 0, col, m[3], kb, 1, 60, 60 + nd, 0, v);
  }
  /* flat roof sunk behind a parapet, with a festival light line on the rim */
  roof(x, y, z, w, d, h, col, rc, D) {
    if (!D) { this.flat(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y + h, rc, 0, .94); return; }
    const t = .03, a = w / 2, b = d / 2, i = a - t, j = b - t, T = y + h;
    this.flat(x - i, z - j, x + i, z + j, y, rc, 0, .86);
    this.side(x + i, z - j, x - i, z - j, y, T, 0, 1, col, 0, .7, .9, 0, 1, 0, 1); this.side(x - i, z - j, x - i, z + j, y, T, 1, 0, col, 0, .7, .9, 0, 1, 0, 1);
    this.side(x - i, z + j, x + i, z + j, y, T, 0, -1, col, 0, .7, .9, 0, 1, 0, 1); this.side(x + i, z + j, x + i, z - j, y, T, -1, 0, col, 0, .7, .9, 0, 1, 0, 1);
    const L = M.FEST;
    this.flat(x - a, z + j, x + a, z + b, T, col, L, 1.06, 0, 0, w, 1); this.flat(x - a, z - b, x + a, z - j, T, col, L, 1.06, 0, 0, w, 1);
    this.flat(x - a, z - j, x - i, z + j, T, col, 0, 1.06); this.flat(x + i, z - j, x + a, z + j, T, col, 0, 1.06);
  }
  cyl(x, y, z, r0, r1, h, n, col, mat = 0, cap = 1, kb = .8, cc) {
    const s = this.nv, sl = (r0 - r1) / Math.max(h, .001), l = Math.hypot(1, sl);
    for (let i = 0; i <= n; i++) { const a = i / n * 6.28319, c = Math.cos(a), q = Math.sin(a); this.v(x + c * r0, y, z + q * r0, c / l, sl / l, q / l, col, kb, mat, i / n * 6, 0); this.v(x + c * r1, y + h, z + q * r1, c / l, sl / l, q / l, col, 1, mat, i / n * 6, h / FH); }
    for (let i = 0; i < n; i++) { const a = s + i * 2; this.q(a + 2, a, a + 1, a + 3); }
    if (cap) { const c = cc === undefined ? col : cc, m = this.v(x, y + h, z, 0, 1, 0, c, 1, 0, 0, 0), e = this.nv; for (let i = 0; i <= n; i++) { const a = i / n * 6.28319; this.v(x + Math.cos(a) * r1, y + h, z + Math.sin(a) * r1, 0, 1, 0, c, .95, 0, 0, 0); } for (let i = 0; i < n; i++) this.tri(m, e + i + 1, e + i); }
  }
  /* turned shape from a list of [radius, height] */
  lathe(x, y, z, P, n, col, mat = 0, kb = .8, sx = 1, sz = 1) {
    const s = this.nv, m = P.length, H = P[m - 1][1] - P[0][1] || 1;
    for (let j = 0; j < m; j++) {
      const a = P[Math.max(0, j - 1)], b = P[Math.min(m - 1, j + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1, k = kb + (1 - kb) * (P[j][1] - P[0][1]) / H;
      for (let i = 0; i <= n; i++) { const t = i / n * 6.28319, c = Math.cos(t), q = Math.sin(t); this.v(x + c * P[j][0] * sx, y + P[j][1], z + q * P[j][0] * sz, c * dy / l, -dr / l, q * dy / l, col, k, mat, i / n * 8, P[j][1] / FH); }
    }
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < n; i++) { const a = s + j * (n + 1) + i, b = a + n + 1; this.q(a + 1, a, b, b + 1); }
  }
  /* ridge roof, ridge along x */
  gable(x, y, z, w, h, d, col, mat, ec) {
    const a = w / 2, b = d / 2, l = Math.hypot(h, b), ny = b / l, nz = h / l, t = y + h;
    this.q(this.v(x - a, y, z + b, 0, ny, nz, col, .9, mat, 0, 0), this.v(x + a, y, z + b, 0, ny, nz, col, .9, mat, w, 0), this.v(x + a, t, z, 0, ny, nz, col, 1.05, mat, w, l), this.v(x - a, t, z, 0, ny, nz, col, 1.05, mat, 0, l));
    this.q(this.v(x + a, y, z - b, 0, ny, -nz, col, .9, mat, 0, 0), this.v(x - a, y, z - b, 0, ny, -nz, col, .9, mat, w, 0), this.v(x - a, t, z, 0, ny, -nz, col, 1.05, mat, w, l), this.v(x + a, t, z, 0, ny, -nz, col, 1.05, mat, 0, l));
    if (ec >= 0) { this.tri(this.v(x + a, y, z + b, 1, 0, 0, ec, .9, 0, 0, 0), this.v(x + a, y, z - b, 1, 0, 0, ec, .9, 0, 0, 0), this.v(x + a, t, z, 1, 0, 0, ec, 1, 0, 0, 0)); this.tri(this.v(x - a, y, z - b, -1, 0, 0, ec, .9, 0, 0, 0), this.v(x - a, y, z + b, -1, 0, 0, ec, .9, 0, 0, 0), this.v(x - a, t, z, -1, 0, 0, ec, 1, 0, 0, 0)); }
  }
  /* saw-tooth factory roof: n teeth along x, glass facing north light */
  saw(x, y, z, w, h, d, n, col, gc) {
    const t = w / n, b = d / 2;
    for (let i = 0; i < n; i++) { const a = x - w / 2 + i * t, l = Math.hypot(t, h);
      this.q(this.v(a, y + h, z + b, h / l, t / l, 0, col, 1, M.TIN, 0, 0), this.v(a + t, y, z + b, h / l, t / l, 0, col, .82, M.TIN, 0, l), this.v(a + t, y, z - b, h / l, t / l, 0, col, .82, M.TIN, d, l), this.v(a, y + h, z - b, h / l, t / l, 0, col, 1, M.TIN, d, 0));
      this.side(a, z - b, a, z + b, y, y + h, -1, 0, gc, M.GLASS, .9, 1, 0, d * 6, 0, 1);
      this.tri(this.v(a, y, z + b, 0, 0, 1, 0xA8654B, .9, 0, 0, 0), this.v(a + t, y, z + b, 0, 0, 1, 0xA8654B, .9, 0, 0, 0), this.v(a, y + h, z + b, 0, 0, 1, 0xA8654B, 1, 0, 0, 0));
      this.tri(this.v(a + t, y, z - b, 0, 0, -1, 0xA8654B, .9, 0, 0, 0), this.v(a, y, z - b, 0, 0, -1, 0xA8654B, .9, 0, 0, 0), this.v(a, y + h, z - b, 0, 0, -1, 0xA8654B, 1, 0, 0, 0)); }
  }
  /* leafy clump */
  leaf(x, y, z, r, h, col, sd, kind, n = 6, rings = 3) {
    const s = this.nv; for (let j = 0; j <= rings; j++) { const p = j / rings * 3.14159, rr = Math.sin(p) * r, yy = y + h / 2 - Math.cos(p) * h / 2; for (let i = 0; i <= n; i++) { const t = (i % n) / n * 6.28319 + sd, w = 1 + ((U.hash(sd * 91 + (i % n) * 7 + j * 31) & 255) / 255 - .5) * .42 * (j && j < rings ? 1 : 0), c = Math.cos(t), q = Math.sin(t); this.v(x + c * rr * w, yy, z + q * rr * w, c * Math.sin(p), -Math.cos(p) * .8 + .25, q * Math.sin(p), col, .58 + .5 * j / rings, M.LEAF, kind, (sd & 15) / 16, .3 + .6 * j / rings); } }
    for (let j = 0; j < rings; j++) for (let i = 0; i < n; i++) { const a = s + j * (n + 1) + i, b = a + n + 1; if (j) this.tri(a + 1, a, b); if (j < rings - 1 || !j) this.tri(a + 1, b, b + 1); }
  }
  /* striped sloping cloth */
  awning(x, y, z, w, d, drop, col) { const a = w / 2; this.q(this.v(x - a, y - drop, z + d, 0, .85, .5, col, .95, M.AWN, 0, 1), this.v(x + a, y - drop, z + d, 0, .85, .5, col, .95, M.AWN, w * 12, 1), this.v(x + a, y, z, 0, .85, .5, col, 1.05, M.AWN, w * 12, 0), this.v(x - a, y, z, 0, .85, .5, col, 1.05, M.AWN, 0, 0)); this.q(this.v(x - a, y, z, 0, -1, 0, col, .5, 0, 0, 0), this.v(x + a, y, z, 0, -1, 0, col, .5, 0, 0, 0), this.v(x + a, y - drop, z + d, 0, -1, 0, col, .5, 0, 0, 0), this.v(x - a, y - drop, z + d, 0, -1, 0, col, .5, 0, 0, 0)); }
}
X.Geo = Geo;

/* ---------- Colours: limewash, brick, tin, paint ---------- */
const LIME = [0xEBC3AE, 0xB4D6C8, 0xB2CFE2, 0xF2DE9E, 0xF4EFE4, 0xF0C79E, 0xD2C4DE, 0xE3B25C, 0x8CBBAE, 0xEFE8D8, 0xE5A08C, 0xC9D9A4, 0xF3E6C4, 0xA9C4D6];
const TRIM = [0x2F6C78, 0xB23B4E, 0xE08A2B, 0x3F7A52, 0x7A4B36, 0x355C8C, 0xC4486B, 0xF2EDE2];
const SHOPC = [0xE3D3B0, 0xCDB894, 0xB4C8CE, 0xE6BE94, 0xD2AEB8, 0xB7CBA6, 0xE4DCCB, 0xC98F6E, 0x9DB7A8];
const CLOTH = [0xC2336B, 0x1F7A8C, 0xE2A02B, 0x3E8E54, 0xB4432F, 0x4B5FA8, 0xEDE6D6];
const BRICK = 0xB0654A, ROOFC = 0xC7BBA6, TANK = 0x2A2D30, WHITE = 0xF4F1EA, STEEL = 0x8C949A, CONC = 0xBDB6A8, WOOD = 0x8A6242;
X.CLOTH = CLOTH;
const ROOFS = [0xC7BBA6, 0xB89E88, 0xB37A62, 0xD6D0C2, 0xAFAA9E, 0xC2B49A];
const P = (a, s) => a[(s >>> 0) % a.length], R = (s, n) => ((U.hash(s + n * 977) >>> 8) % 1000) / 1000, RI = (s, n, k) => (U.hash(s + n * 977) >>> 9) % k;

const tank = (g, x, y, z, c = TANK) => { g.box(x, y, z, .1, .05, .1, CONC); g.cyl(x, y + .05, z, .052, .052, .09, 6, c, 0, 1, .85); };
const plant = (g, x, y, z, s, k = .06) => g.leaf(x, y, z, k, k * 1.9, 0x5E8A3C, s, 0, 5, 2);
const rail = (g, x, y, z, w, d, col, h = .075) => { g.box(x, y, z, w, .02, d, CONC); g.side(x - w / 2, z + d / 2, x + w / 2, z + d / 2, y + .02, y + h, 0, 1, col, 0, .85, 1, 0, 1, 0, 1); g.side(x + w / 2, z + d / 2 - .012, x - w / 2, z + d / 2 - .012, y + .02, y + h, 0, -1, col, 0, .7, .8, 0, 1, 0, 1); };
const cloth = (g, x, y, z, w, s) => { for (let i = 0; i < 4; i++) { const a = x - w / 2 + i * w / 4 + .01, c = P(CLOTH, s + i * 3), b = a + w / 4 - .02, h = .05 + R(s, i) * .03; g.side(a, z, b, z, y - h, y, 0, 1, c, 0, .9, 1, 0, 1, 0, 1); g.side(b, z - .002, a, z - .002, y - h, y, 0, -1, c, 0, .8, .9, 0, 1, 0, 1); } };
const door = (g, x, z, w, h, c) => g.side(x - w / 2, z, x + w / 2, z, 0, h, 0, 1, c, 0, .8, 1, 0, 1, 0, 1);
const tree = X.tree = (g, x, y, z, k, s, D, kind) => {
  if (kind === undefined) kind = [0, 0, 1, 2, 0, 3, 0, 2][s & 7];
  const col = [0x6F9440, 0x5C8C48, 0x6E9A44, 0x86A048][kind], a = s * 1.7;
  if (kind === 1) { if (D) g.cyl(x, y, z, .018, .014, .1 * k, 4, 0x7A5C40, 0, 0); g.lathe(x, y + .07 * k, z, [[.02 * k, 0], [.105 * k, .12 * k], [.085 * k, .36 * k], [.045 * k, .58 * k], [0, .72 * k]], D ? 6 : 4, col, M.LEAF, .6); return; }
  if (!D) { g.leaf(x, y + .1 * k, z, .2 * k, .36 * k, col, s, kind, 4, 2); return; }
  const h = (kind === 0 ? .22 : .2) * k; g.cyl(x, y, z, .026 * k, .018 * k, h + .05, 4, 0x7A5C40, 0, 0, .7);
  if (kind > 1) { g.leaf(x, y + h, z, .27 * k, .2 * k, col, s, kind, 7, 3); g.leaf(x + Math.cos(a) * .1 * k, y + h + .07 * k, z + Math.sin(a) * .1 * k, .17 * k, .15 * k, col, s + 3, kind, 5, 2); }
  else { g.leaf(x, y + h, z, .19 * k, .3 * k, col, s, kind, 6, 3); g.leaf(x + Math.cos(a) * .11 * k, y + h - .02, z + Math.sin(a) * .11 * k, .14 * k, .2 * k, col, s + 5, kind, 5, 2); g.leaf(x - Math.cos(a) * .1 * k, y + h + .04 * k, z - Math.sin(a) * .09 * k, .13 * k, .19 * k, col, s + 9, kind, 5, 2); }
};
const lampP = (g, x, z, h = .5) => { g.box(x, 0, z, .016, h, .016, 0x4A5258); g.box(x, h, z, .06, .02, .03, 0xFFE2A8, M.LAMP); };
const fence = (g, w, d, col, h = .07, gap = .26) => { const a = w / 2, b = d / 2; g.box(0, 0, -b, w, h, .02, col); g.box(-a, 0, 0, .02, h, d, col); g.box(a, 0, 0, .02, h, d, col); const l = (w - gap) / 2; g.box(-a + l / 2, 0, b, l, h, .02, col); g.box(a - l / 2, 0, b, l, h, .02, col); };
const ground = (g, w, d, col, mat = M.PAVE) => g.flat(-w / 2, -d / 2, w / 2, d / 2, .014, col, mat);
const car = (g, x, z, a, col) => { const c = g.c, s = g.s, ox = g.ox, oz = g.oz; g.ox = ox + x * c + z * s; g.oz = oz - x * s + z * c; const b = Math.atan2(s, c) + a; g.turn(b); g.box(0, .02, 0, .115, .05, .27, col); g.box(0, .07, -.01, .1, .045, .14, 0x2E3A42, 0, 1, col); g.c = c; g.s = s; g.ox = ox; g.oz = oz; };
X.car = car;

/* ---------- Homes ---------- */
const HM = [null,
  (g, s, D) => {                                                    // a family house with a terrace
    const bare = s % 7 === 3, c = bare ? BRICK : P(LIME, s), t = P(TRIM, s >> 4), fl = 1 + (RI(s, 1, 10) < 6 ? 1 : 0), w = .78 + R(s, 2) * .14, d = .66 + R(s, 3) * .14, h = fl * FH, z = -.06;
    g.wall(0, 0, z, w, h + .06, d, c, bare ? M.BRICK : M.WALL, .27); g.roof(0, h, z, w, d, .06, c, P(ROOFS, s >> 5), D);
    if (!D) return; const f = z + d / 2, dx = (R(s, 4) - .5) * w * .5;
    door(g, dx, f + .004, .1, .19, t); g.box(dx, .2, f + .05, .2, .015, .1, c); if (fl > 1) { rail(g, dx * -.6, FH, f + .055, w * .52, .11, t); }
    g.box(-w * .26, h, z - d * .18, .22, .2, .2, c); g.side(-w * .26 - .035, z - d * .18 + .102, -w * .26 + .035, z - d * .18 + .102, h, h + .15, 0, 1, t, 0, .9, 1, 0, 1, 0, 1); tank(g, w * .28, h, z - d * .2);
    if (s & 1) cloth(g, .06, h + .14, z + d * .12, w * .5, s); if (s & 2) { g.box(-w * .2, 0, .44, w * .5, .08, .02, c); g.box(w * .34, 0, .44, w * .3, .08, .02, c); plant(g, w * .38, 0, .36, s); } else if (s & 4) plant(g, -w * .34, 0, f + .1, s, .08);
    if (s % 5 === 1) { g.q(g.v(.05, h + .04, z + .02, 0, .8, .6, 0x24364A, 1, M.SOLAR, 0, 0), g.v(.24, h + .04, z + .02, 0, .8, .6, 0x24364A, 1, M.SOLAR, 2, 0), g.v(.24, h + .11, z - .08, 0, .8, .6, 0x24364A, 1, M.SOLAR, 2, 1), g.v(.05, h + .11, z - .08, 0, .8, .6, 0x24364A, 1, M.SOLAR, 0, 1)); }
  },
  (g, s, D) => {                                                    // builder floors: narrow, balconies in front
    const c = P(LIME, s), t = P(TRIM, s >> 3), fl = 3 + RI(s, 1, 2), w = .84 + R(s, 2) * .08, d = .74, z = -.07, old = s % 6 === 2, back = s % 3 === 1, h = (back ? fl - 1 : fl) * FH;
    g.wall(0, 0, z, w, h + .07, d, c, old ? M.ARCH : M.WALL, old ? .28 : .24); g.roof(0, h, z, w, d, .07, c, P(ROOFS, s >> 5), D);
    if (back) { g.wall(-w * .12, h, z - d * .12, w * .74, FH + .05, d * .74, c, M.WALL, .24, .9); g.roof(-w * .12, h + FH, z - d * .12, w * .74, d * .74, .05, c, P(ROOFS, s >> 6), D); }
    if (!D) return; const f = z + d / 2;
    if (old) { for (let i = 1; i < fl; i++) g.box(0, i * FH - .02, f + .02, w + .04, .035, .06, WHITE); for (const q of [-1, 1]) { g.box(q * w * .28, FH * 1.02, f + .07, .2, FH * .86, .12, c); g.side(q * w * .28 - .1, f + .132, q * w * .28 + .1, f + .132, FH * 1.05, FH * 1.85, 0, 1, c, M.ARCH, 1, 1, 0, 1, 0, 1); g.gable(q * w * .28, FH * 1.88, f + .07, .24, .06, .16, 0xA8654B, M.TIN, c); } door(g, 0, f + .004, .16, .21, 0x7A4B36); tank(g, w * .3, back ? h : h, z + d * .28); plant(g, -w * .36, h, z + d * .36, s); return; }
    g.box(-w * .5 + .05, 0, f + .01, .07, h + .07, .03, t);
    for (let i = 1; i < (back ? fl - 1 : fl); i++) { rail(g, .05, i * FH, f + .06, w * .82, .12, i & 1 ? t : WHITE); if (RI(s, i, 3) === 0) cloth(g, .1, i * FH + .2, f + .1, w * .4, s + i); if (RI(s, i + 9, 3) === 0) g.box(w / 2 + .025, i * FH + .1, z + (R(s, i) - .5) * .4, .05, .06, .09, WHITE); }
    door(g, .16, f + .004, .1, .19, t); g.side(-.26, f + .005, .04, f + .005, 0, .2, 0, 1, 0x6B7075, M.TIN, .8, 1, 0, .3, 0, 1);
    const T0 = back ? h + FH : h; g.box(w * .12, T0, z - d * .2, .24, .2, .22, c); tank(g, -w * .3, T0, z - d * .22); tank(g, -w * .14, T0, z - d * .26, 0x2F62A0); if (s & 1) plant(g, -w * .36, h, z + d * .3, s); if (s & 8) cloth(g, -.05, h + .16, z + d * .2, w * .5, s);
  },
  (g, s, D) => {                                                    // apartment block on a 2x2 plot
    const c = P(LIME, s), t = P(TRIM, s >> 3), fl = 6 + RI(s, 1, 3), h = fl * FH; ground(g, 1.94, 1.94, 0xC4BCAA);
    const B = [M.BALC, M.WALL, M.BALC, M.WALL];
    g.box(0, 0, -.12, 1.42, FH, 1.0, 0x8F877B, 0, .6); for (const x of [-.42, .42]) { g.wall(x, FH, -.12, .74, h - FH + .09, 1.16, c, M.WALL, .25, .85, B); g.roof(x, h, -.12, .74, 1.16, .09, c, ROOFC, D); }
    g.wall(0, FH, -.12, .16, h - FH + .3, .9, t, M.PLAIN, .3, .85); g.flat(-.08, -.57, .08, .33, h + .3, t);
    if (!D) return; for (const x of [-.77, .77]) g.box(x, FH, .3, .05, h - FH, .08, t); tank(g, -.5, h, -.4); tank(g, -.36, h, -.4); tank(g, .5, h, -.4); tank(g, .36, h, -.4, 0x2F62A0); g.box(.42, h, .1, .3, .02, .34, 0x24364A, M.SOLAR);
    fence(g, 1.92, 1.92, c, .09, .5); tree(g, -.78, 0, .7, .9, s, 1, 1); tree(g, .8, 0, .72, .9, s + 1, 1, 1); tree(g, .8, 0, -.84, .8, s + 2, 1, 0); car(g, -.4, .68, 1.57, P(CLOTH, s)); car(g, .36, .68, 1.57, WHITE); plant(g, -.1, 0, .82, s); plant(g, .1, 0, .82, s + 1);
  },
  (g, s, D) => {                                                    // apartment towers
    const c = P(LIME, s + 4), t = P(TRIM, s >> 3), fl = 11 + RI(s, 1, 5), h = fl * FH, w = .72; ground(g, 1.94, 1.94, 0xBDB7AA); const B = [M.BALC, M.WALL, M.BALC, M.WALL];
    g.wall(0, 0, -.1, 1.72, FH * 1.6, 1.36, 0xD9D2C4, M.SHOP, .43); g.roof(0, FH * 1.5, -.1, 1.72, 1.36, .04, 0xD9D2C4, 0x9DB07A, D);
    const T = [[-.46, -.22, h], [.46, .02, h - FH * RI(s, 5, 4)]];
    for (const [x, z, H] of T) { g.wall(x, FH * 1.5, z, w, H - FH * 1.5 + .1, .92, c, M.WALL, .24, .88, B); g.roof(x, H, z, w, .92, .1, c, ROOFC, D); g.wall(x + (x < 0 ? w / 2 : -w / 2), FH * 1.5, z - .1, .12, H - FH * 1.5 + .34, .5, t, M.PLAIN, .3, .9); if (!D) continue; g.flat(x + (x < 0 ? w / 2 : -w / 2) - .06, z - .35, x + (x < 0 ? w / 2 : -w / 2) + .06, z + .15, H + .34, t); g.box(x, H, z - .1, .3, .22, .3, c); tank(g, x - .2, H, z + .26); tank(g, x + .2, H, z + .26); for (let i = 4; i < fl; i += 4) g.box(x, i * FH, z, w + .03, .035, .95, t); }
    if (!D) return; g.box(.06, FH * 1.5, .3, .5, .012, .3, 0x4FA3B5, M.POOL); for (let i = 0; i < 5; i++) tree(g, -.84 + i * .42, 0, .86, .75, s + i, 1, i & 1 ? 1 : 0); g.box(0, FH * .9, .66, .5, .03, .2, t); plant(g, -.5, FH * 1.5, .34, s, .08); plant(g, .6, FH * 1.5, .44, s, .08);
  }];

/* ---------- Bazaar ---------- */
const hoard = (g, x, y, z, w, s) => { const bk = 0x59606A; g.box(x - w * .4, y, z, .02, .12, .02, STEEL); g.box(x + w * .4, y, z, .02, .12, .02, STEEL); g.box(x, y + .1, z, w, w * .42, .02, bk, 0, 1); for (let i = 0; i < 4; i++) g.box(x - w * .36 + i * w * .24, y + .1, z - .014, .012, w * .42, .01, 0x7C858E); g.side(x - w / 2, z + .012, x + w / 2, z + .012, y + .1, y + .1 + w * .42, 0, 1, P(CLOTH, s), M.SIGN, 1, 1, 0, 5, 0, 1); };
const sign = (g, x, y, z, w, h, s) => { g.box(x, y, z, w, h, .03, P(CLOTH, s), 0, .9); g.side(x - w / 2, z + .017, x + w / 2, z + .017, y, y + h, 0, 1, P(CLOTH, s), M.SIGN, 1, 1, 0, Math.max(2, Math.round(w * 9)), 0, 1); };
const SM = [null,
  (g, s, D) => {
    const c = P(SHOPC, s), fl = 1 + RI(s, 1, 2), w = .93, d = .76, h = fl * FH, z = -.08, f = z + d / 2;
    g.wall(0, 0, z, w, h + .06, d, c, M.WALL, .27, .72, [M.SHOP, M.WALL, M.WALL, M.WALL]); g.roof(0, h, z, w, d, .06, c, P(ROOFS, s >> 5), D); if (!D) { g.box(0, FH - .06, f + .02, w, .1, .03, P(CLOTH, s)); return; }
    const n = 2 + (s & 1), k = w / n; for (let i = 0; i < n; i++) { const x = -w / 2 + k * (i + .5); sign(g, x, FH - .07, f + .02, k * .94, .1, s + i * 5); g.awning(x, FH - .075, f + .03, k * .92, .13, .05, P(CLOTH, s + i * 3 + 1)); g.box(x + .06, 0, f + .08, .08, .06, .06, P([0xB98A55, 0xC2672F, 0x5E8A3C, 0xD9B14A], s + i)); }
    if (fl > 1 && s % 6 === 2) hoard(g, .1, h + .02, f - .06, .5, s >> 2); tank(g, -w * .3, h, z - d * .22); g.box(w * .2, h, z - d * .2, .22, .18, .2, c); if (s & 4) g.box(-w * .1, h, z + .02, .12, .08, .12, WHITE);
  },
  (g, s, D) => {
    const c = P(SHOPC, s), fl = 3 + RI(s, 1, 3), w = .94, d = .8, h = fl * FH, z = -.07, f = z + d / 2, gl = s & 1;
    g.wall(0, 0, z, w, h + .07, d, c, M.WALL, .24, .72, [gl ? M.GLASS : M.WALL, M.WALL, M.WALL, M.WALL]); g.side(-w / 2, f + .003, w / 2, f + .003, 0, FH, 0, 1, c, M.SHOP, .72, 1, 0, 3, 0, 1); g.roof(0, h, z, w, d, .07, c, P(ROOFS, s >> 5), D);
    if (!D) { g.box(0, FH, f + .02, w, .1, .03, P(CLOTH, s)); return; }
    for (let i = 0; i < 3; i++) sign(g, -w / 3 + i * w / 3, FH - .06, f + .02, w * .31, .1, s + i * 7); for (let i = 1; i < fl; i++) if (RI(s, i, 3)) sign(g, (R(s, i + 3) - .5) * .3, i * FH + .19, f + .02, .4 + R(s, i) * .4, .085, s + i * 11);
    g.box(w / 2 - .02, FH, f + .07, .025, h - FH, .12, P(CLOTH, s + 2)); g.side(w / 2 - .007, f + .13, w / 2 - .007, f + .01, FH, h, 1, 0, P(CLOTH, s + 2), M.SIGN, 1, 1, 0, 1, 0, 6); g.side(w / 2 - .034, f + .01, w / 2 - .034, f + .13, FH, h, -1, 0, P(CLOTH, s + 2), M.SIGN, 1, 1, 0, 1, 0, 6);
    if (s % 5 === 2) hoard(g, -.05, h + .05, f - .08, .72, s >> 3); tank(g, -.3, h, z - .22); for (let i = 0; i < 3; i++) g.box(-.05 + i * .16, h, z - .2, .1, .07, .1, 0xD9DCDC); for (let i = 0; i < 2; i++) g.awning(-.24 + i * .48, FH - .065, f + .03, .4, .12, .05, P(CLOTH, s + i));
  },
  (g, s, D) => {
    const c = P([0xD9D3C6, 0xC9CFD2, 0xE4D6BE, 0xBFC8C4], s), fl = 4 + RI(s, 1, 3), h = fl * FH, t = P(CLOTH, s >> 2); ground(g, 1.96, 1.96, 0xB9B4AA);
    g.wall(0, 0, -.14, 1.66, h + .1, 1.4, c, M.WALL, .24, .75, [M.GLASS, M.WALL, M.WALL, M.WALL]); g.side(-.83, .563, .83, .563, 0, FH * 1.2, 0, 1, c, M.SHOP, .75, 1, 0, 5, 0, 1); g.roof(0, h, -.14, 1.66, 1.4, .1, c, ROOFC, D);
    g.box(-.62, 0, .6, .28, h + .28, .1, t); if (!D) return; sign(g, .14, FH * 1.2, .6, 1.2, .14, s); sign(g, .3, h - .1, .58, .9, .2, s + 3); g.side(-.76, .652, -.48, .652, FH * 1.5, h + .2, 0, 1, t, M.SIGN, 1, 1, 0, 1, 0, 8);
    for (let i = 0; i < 5; i++) g.box(-.5 + i * .25, h, -.5, .16, .1, .2, 0xD2D6D6); tank(g, .66, h, -.6); tank(g, .52, h, -.6); g.box(-.3, h, -.1, .34, .2, .3, c); for (let i = 0; i < 4; i++) car(g, -.6 + i * .36, .84, .3, P([WHITE, 0x8C2F2F, 0x3E4A54, 0xC9C2B4], s + i)); tree(g, .88, 0, .84, .7, s, 1, 1);
  },
  (g, s, D) => {
    const c = P([0xA9BFC9, 0xB7C3B8, 0xC8C2B4, 0x9FB2C4], s), fl = 11 + RI(s, 1, 6), h = fl * FH, t = P(TRIM, s >> 2); ground(g, 1.96, 1.96, 0xB4B2AC);
    g.wall(0, 0, -.06, 1.62, FH * 2.4, 1.44, 0xD8D3C8, M.SHOP, .4); g.roof(0, FH * 2.3, -.06, 1.62, 1.44, .05, 0xD8D3C8, 0x9DB07A, D);
    g.wall(-.14, FH * 2.3, -.1, 1.02, h - FH * 2.3 + .1, 1.0, c, M.GLASS, .22, .9); g.roof(-.14, h, -.1, 1.02, 1.0, .1, c, 0xA7ABA8, D); const H2 = h * .72; g.wall(.5, FH * 2.3, -.02, .36, H2 - FH * 2.3, .78, 0xE6E1D6, M.WALL, .2, .9); g.flat(.32, -.41, .68, .37, H2, ROOFC);
    if (!D) return; g.box(-.62, FH * 2.3, -.1, .05, h - FH * 2 + .2, 1.03, t); sign(g, -.14, h - .24, .42, .8, .16, s); g.box(-.14, h, -.1, .5, .16, .5, 0xC2C6C4); g.box(-.14, h + .16, -.1, .02, .5, .02, STEEL); g.box(-.14, h + .64, -.1, .03, .03, .03, 0xE0403A, M.LAMP); g.box(0, FH * 1.1, .76, .8, .03, .22, t); for (let i = 0; i < 4; i++) tree(g, -.84 + i * .56, 0, .88, .7, s + i, 1, 1); car(g, .4, -.86, 1.57, WHITE); car(g, -.2, -.86, 1.57, 0x3E4A54);
  }];

/* ---------- Mills ---------- */
const stack = (g, x, z, h, r, c, D, rate) => { g.lathe(x, 0, z, [[r, 0], [r * .74, h * .96], [r * .86, h * .97], [r * .82, h]], D ? 8 : 5, c, 0, .75); if (D) { g.cyl(x, h - .015, z, r * .6, r * .6, .016, 8, 0x1E1C1B, 0, 1); for (let i = 1; i < 4; i++) g.cyl(x, h * (.62 + i * .1), z, r * .84, r * .83, h * .035, 8, WHITE, 0, 0, 1); } g.smoke.push([g.ox + x * g.c + z * g.s, g.oy + h, g.oz - x * g.s + z * g.c, rate]); };
const WM = [null,
  (g, s, D) => {
    const br = s & 1, c = br ? BRICK : P([0xC9BFA8, 0xA8B4B0, 0xBFA888], s), r = P([0x9FA8A8, 0x8C6A54, 0x6F8C94, 0xA8A08C], s >> 2); ground(g, .98, .98, 0xA99C86);
    g.wall(-.06, 0, -.08, .8, .3, .62, c, br ? M.BRICK : M.WALL, .3, .7); g.gable(-.06, .3, -.08, .86, .17, .7, r, M.TIN, c); stack(g, .38, -.3, .78 + R(s, 3) * .3, .045, BRICK, D, .35); if (!D) return;
    g.side(-.2, .234, .06, .234, 0, .22, 0, 1, 0x5C6268, M.TIN, .8, 1, 0, .3, 0, 1); for (let i = 0; i < 4; i++) g.cyl(.3 + (i & 1) * .1, 0, .28 + (i >> 1) * .1, .036, .036, .08, 6, P([0x2F62A0, 0xB4432F, 0x3E8E54], s + i)); g.box(-.3, 0, .36, .16, .08, .12, WOOD); fence(g, .96, .96, 0xB79A7C, .07, .34); if (s & 4) for (let i = 0; i < 3; i++) g.box(-.05 + i * .11, .0, .4, .08, .1, .012, P([0x9C6B3E, 0xC09058, 0x7A4A2C], s + i));
  },
  (g, s, D) => {
    const c = P([BRICK, 0xA8573F, 0xBC7A58], s); ground(g, .98, .98, 0xA39680); g.wall(-.05, 0, -.04, .82, FH * 2, .74, c, M.BRICK, .2, .7); g.saw(-.05, FH * 2, -.04, .82, .15, .74, 4, 0x9AA3A2, 0xBFD0D2); stack(g, .41, -.33, 1.35 + R(s, 2) * .35, .055, 0xB56A4C, D, .7); if (!D) return;
    g.box(-.05, FH * 2 - .03, .34, .84, .03, .02, WHITE); g.side(-.2, .333, .1, .333, 0, .24, 0, 1, 0x4F6A70, M.TIN, .8, 1, 0, .3, 0, 1); sign(g, -.05, FH * 1.02, .35, .5, .09, s); g.box(.42, 0, .2, .1, .14, .24, 0xC9C2B4); for (let i = 0; i < 3; i++) g.box(-.32 + i * .12, 0, .42, .1, .07 + (i & 1) * .05, .08, P([0xD9CDB2, 0xB98A55, 0x8A6242], s + i));
  },
  (g, s, D) => {
    const c = P([BRICK, 0xC4BBA8, 0xA9B5B4], s); ground(g, 1.96, 1.96, 0x9F9583); const m = c === BRICK ? M.BRICK : M.WALL;
    g.wall(-.16, 0, -.3, 1.5, FH * 2.4, 1.12, c, m, .22, .7); g.saw(-.16, FH * 2.4, -.3, 1.5, .2, 1.12, 6, 0x98A19F, 0xBFD0D2); g.wall(-.52, 0, .56, .72, FH * 2.6, .44, 0xE6DDC8, M.WALL, .22); g.flat(-.88, .34, -.16, .78, FH * 2.6, ROOFC); stack(g, .78, -.7, 2.3, .085, 0xBF5A44, D, 1.2); stack(g, .78, -.36, 2.0, .075, 0xBF5A44, D, 1); if (!D) return;
    for (let i = 0; i < 3; i++) { g.cyl(.76, 0, .06 + i * .27, .12, .12, .42, 9, 0xD4D8D6); g.lathe(.76, .42, .06 + i * .27, [[.12, 0], [.08, .05], [0, .07]], 9, 0xC2C8C8); } g.box(.52, .3, .32, .46, .03, .03, STEEL); g.box(.3, 0, .72, .3, .2, .3, 0xB9AE98); car(g, .05, .74, 0, 0xE2A02B); car(g, .2, .74, 0, 0x2F62A0); sign(g, -.52, FH * 1.9, .79, .56, .13, s); fence(g, 1.94, 1.94, 0xB79A7C, .09, .6);
  },
  (g, s, D) => {
    const t = P([0x2F7F86, 0x3E8E54, 0x355C8C], s); ground(g, 1.96, 1.96, 0xA9A79C); g.wall(-.1, 0, -.22, 1.6, FH * 2.8, 1.24, 0xEDEBE4, M.PLAIN, .3, .8); g.roof(-.1, FH * 2.7, -.22, 1.6, 1.24, .04, 0xEDEBE4, 0xD5D6D0, D); g.wall(.44, 0, .6, .8, FH * 3, .42, 0xBFD0D2, M.GLASS, .2); g.flat(.04, .39, .84, .81, FH * 3, 0xD5D6D0); g.box(-.1, FH * 2.05, -.22, 1.62, .1, 1.26, t); stack(g, .8, -.78, 1.3, .06, 0xE4E2DA, D, .18); if (!D) return;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) g.box(-.68 + i * .36, FH * 2.7, -.6 + j * .36, .3, .015, .26, 0x24364A, M.SOLAR); for (let i = 0; i < 4; i++) tree(g, -.84 + i * .22, 0, .84, .7, s + i, 1, i & 1); sign(g, .44, FH * 2.4, .82, .6, .13, s); g.side(-.6, .403, -.3, .403, 0, .3, 0, 1, t, M.TIN, .8, 1, 0, .4, 0, 1); car(g, -.45, .58, 0, WHITE);
  }];

/* Bricks, columns and bamboo while a building goes up */
X.site = (g, w, d, fl, p, s, D) => {
  const n = Math.max(1, Math.ceil(fl * p)), W = w * .84, E = d * .8; ground(g, w * .98, d * .98, 0xB39F80, M.SAND);
  for (let i = 0; i < n; i++) { const y = i * FH; if (i < n - 1 && D) g.wall(0, y, 0, W * .96, FH * .8, E * .96, BRICK, M.BRICK, .27, .7); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * W * .46, y, b * E * .46, .05, FH, .05, CONC); g.box(0, y + FH - .02, 0, W, .03, E, 0xCBC4B6, 0, .7); }
  if (!D) return; const H = n * FH + .12, m = Math.max(2, Math.round(W / .24)); for (let i = 0; i <= m; i++) g.box(-W / 2 + W * i / m, 0, E / 2 + .05, .012, H, .012, 0xC79A4E); for (let i = 1; i <= n; i++) g.box(0, i * FH - .08, E / 2 + .055, W + .06, .012, .012, 0xC79A4E);
  g.lathe(W * .3, 0, d * .42, [[.12, 0], [0, .09]], 6, 0xD8C49A); for (let i = 0; i < 3; i++) g.box(-W * .3, i * .035, d * .42, .16, .032, .09, BRICK);
  if (fl > 5) { g.box(W * .5, 0, -E * .5, .05, H + .7, .05, 0xE2A02B); g.box(W * .5 - .3, H + .62, -E * .5, 1.0, .04, .04, 0xE2A02B); g.box(W * .5 + .16, H + .56, -E * .5, .1, .08, .08, CONC); }
};
X.floors = (ty, l, s) => ty === 1 ? [0, 2, 3 + RI(s, 1, 2), 6 + RI(s, 1, 3), 11 + RI(s, 1, 5)][l] : ty === 2 ? [0, 2, 3 + RI(s, 1, 3), 4 + RI(s, 1, 3), 11 + RI(s, 1, 6)][l] : [0, 1, 2, 3, 3][l];

/* ---------- City buildings ---------- */
const V = {};
const plus = (g, x, y, z, k, c = 0x2B78B8) => { g.box(x, y - k * .16, z, k, k * .32, .012, c, M.LAMP); g.box(x, y - k * .5, z, k * .32, k, .013, c, M.LAMP); };
V.bore = (g, s, D) => { ground(g, .96, .96, 0xC0B59E); g.wall(-.14, 0, -.14, .46, .3, .42, 0x9CC4DA, M.WALL, .4); g.roof(-.14, .27, -.14, .46, .42, .03, 0x9CC4DA, ROOFC, D); if (!D) return; g.cyl(.24, 0, .1, .05, .05, .16, 8, 0x3A6EA5); g.box(.24, .16, .1, .13, .05, .05, 0x2F5480); g.box(.12, .06, .22, .3, .035, .035, 0x3A6EA5); g.box(-.03, .06, .32, .035, .035, .24, 0x3A6EA5); tank(g, -.2, .3, -.16, 0x2F62A0); fence(g, .92, .92, 0x7FA9C0, .06, .3); };
V.tanki = (g, s, D) => {
  ground(g, .96, .96, 0xC0B59E); const h = 1.25; for (let i = 0; i < (D ? 8 : 4); i++) { const a = i / (D ? 8 : 4) * 6.283; g.cyl(Math.cos(a) * .24, 0, Math.sin(a) * .24, .026, .024, h, 5, 0xD9D5CB, 0, 0, .7); }
  if (D) for (const y of [.4, .8]) g.lathe(0, y, 0, [[.25, 0], [.25, .03]], 8, 0xD9D5CB); g.cyl(0, 0, 0, .05, .05, h, 6, 0x9FB9C8, 0, 0);
  g.lathe(0, h - .02, 0, [[.1, 0], [.36, .16], [.4, .2], [.4, .46], [.36, .5], [.2, .58], [0, .61]], D ? 14 : 8, 0xE3E9EA, 0, .7); if (!D) return; g.lathe(0, h + .24, 0, [[.404, 0], [.404, .09]], 14, 0x2F7FB5, 0, 1); g.lathe(0, h + .14, 0, [[.44, 0], [.44, .02]], 14, 0xC9C4B8); g.box(.3, 0, .34, .2, .16, .16, 0x9CC4DA); fence(g, .92, .92, 0xCFC8B8, .06, .3);
};
const pool = (g, x, z, r, D, c = 0x5E9FA8) => { g.cyl(x, 0, z, r, r, .1, D ? 14 : 8, 0xC9C4B8, 0, 0, .7); g.cyl(x, .0, z, r * .92, r * .92, .085, D ? 14 : 8, c, M.POOL, 0); const m = g.v(x, .086, z, 0, 1, 0, c, 1, M.POOL, 0, 0), e = g.nv, n = D ? 14 : 8; for (let i = 0; i <= n; i++) { const a = i / n * 6.283; g.v(x + Math.cos(a) * r * .94, .086, z + Math.sin(a) * r * .94, 0, 1, 0, c, .9, M.POOL, Math.cos(a) * 3, Math.sin(a) * 3); } for (let i = 0; i < n; i++) g.tri(m, e + i + 1, e + i); if (D) { g.box(x, .1, z, r * 1.95, .025, .05, 0xD9D5CB); g.cyl(x, .08, z, .035, .035, .08, 6, STEEL); } };
V.wworks = (g, s, D) => { ground(g, 1.94, 1.94, 0xBDB59E); g.wall(-.4, 0, .4, .96, FH * 1.6, .7, 0xD5E2E6, M.WALL, .26); g.roof(-.4, FH * 1.5, .4, .96, .7, .05, 0xD5E2E6, ROOFC, D); g.box(-.4, FH * 1.1, .4, .98, .06, .72, 0x2F7FB5); pool(g, -.48, -.48, .4, D); pool(g, .46, -.48, .4, D); if (!D) return; for (let i = 0; i < 3; i++) g.box(.4 + i * .17, .02, .42, .07, .07, .9, 0x3A6EA5); tree(g, .84, 0, .8, .8, s, 1, 1); fence(g, 1.92, 1.92, 0xCFC8B8, .08, .5); };
V.sub = (g, s, D) => { ground(g, .96, .96, 0xA8A294); for (const x of [-.2, .16]) { g.box(x, 0, -.08, .22, .24, .2, 0x8FA39A); if (D) { for (let i = 0; i < 4; i++) g.box(x - .13, .03, -.15 + i * .045, .03, .17, .02, 0x7A8C84); for (let i = 0; i < 3; i++) g.cyl(x - .06 + i * .06, .24, -.08, .012, .008, .09, 5, 0x8A4B33); } } if (!D) return; for (const x of [-.36, .36]) { g.box(x, 0, -.36, .025, .7, .025, STEEL); g.box(x, 0, .1, .025, .7, .025, STEEL); } g.box(0, .68, -.36, .76, .025, .025, STEEL); g.box(0, .68, .1, .76, .025, .025, STEEL); g.box(-.36, .68, -.13, .025, .025, .46, STEEL); g.box(.36, .68, -.13, .025, .025, .46, STEEL); g.box(.26, 0, .32, .26, .2, .16, 0xE6D9A6); g.box(-.2, .0, .4, .1, .1, .012, 0xE8C22E); fence(g, .92, .92, 0x9AA39F, .1, .3); };
V.solar = (g, s, D) => { ground(g, 1.94, 1.94, 0x9DA66E, M.LAWN); for (let j = 0; j < 5; j++) { const z = -.76 + j * .36; g.q(g.v(-.88, .06, z + .13, 0, .86, .5, 0x24364A, 1, M.SOLAR, 0, 0), g.v(.88, .06, z + .13, 0, .86, .5, 0x24364A, 1, M.SOLAR, 12, 0), g.v(.88, .2, z - .1, 0, .86, .5, 0x24364A, 1.1, M.SOLAR, 12, 2), g.v(-.88, .2, z - .1, 0, .86, .5, 0x24364A, 1.1, M.SOLAR, 0, 2)); if (D) { g.q(g.v(.88, .06, z + .13, 0, -1, 0, 0x5A6064, .6, 0, 0, 0), g.v(-.88, .06, z + .13, 0, -1, 0, 0x5A6064, .6, 0, 0, 0), g.v(-.88, .2, z - .1, 0, -1, 0, 0x5A6064, .6, 0, 0, 0), g.v(.88, .2, z - .1, 0, -1, 0, 0x5A6064, .6, 0, 0, 0)); for (let i = 0; i < 4; i++) g.box(-.7 + i * .47, 0, z - .06, .02, .17, .02, STEEL); } } if (D) g.box(.84, 0, .86, .14, .16, .12, WHITE); };
V.thermal = (g, s, D) => {
  ground(g, 2.94, 2.94, 0x8F887C); g.wall(-.5, 0, -.2, 1.3, 1.5, 1.0, 0xB9B4A8, M.TIN, .3, .7); g.flat(-1.15, -.7, .15, .3, 1.5, 0x9A968C); g.wall(-.5, 0, .75, 1.5, .7, .7, 0xC9C2B0, M.WALL, .25); g.flat(-1.25, .4, .25, 1.1, .7, ROOFC); g.box(-.5, 1.3, -.2, 1.32, .08, 1.02, 0xB4432F);
  for (const z of [-.85, .35]) g.lathe(.9, 0, z, [[.52, 0], [.42, .5], [.34, 1.0], [.33, 1.35], [.38, 1.75]], D ? 16 : 8, 0xD5D0C4, 0, .72); stack(g, -1.15, -1.1, 3.5, .13, 0xC25243, D, 2.4); g.smoke.push([g.ox + .9 * g.c - .85 * g.s, g.oy + 1.7, g.oz - .9 * g.s - .85 * g.c, -1.2]);
  if (!D) return; g.lathe(.75, 0, 1.15, [[.5, 0], [.3, .2], [0, .3]], 9, 0x33312F); g.box(-.05, .7, .95, 1.3, .05, .06, STEEL); for (let i = 0; i < 4; i++) g.box(.1 + i * .02, .1 + i * .3, -.2, .3, .03, .5, STEEL); fence(g, 2.9, 2.9, 0xA89F8C, .1, .7);
};
V.safai = (g, s, D) => { ground(g, .96, .96, 0xB3AC98); g.wall(-.1, 0, -.18, .68, .3, .44, 0x8FC08A, M.WALL, .3); g.gable(-.1, .3, -.18, .74, .1, .52, 0x6E8C76, M.TIN, 0x8FC08A); if (!D) return; g.box(.0, .02, .24, .34, .12, .15, 0x3E8E54); g.box(.2, .02, .24, .1, .11, .15, 0xE8E2D0); for (let i = 0; i < 4; i++) g.box(-.36 + i * .1, 0, .4, .07, .1, .07, i & 1 ? 0x2F62A0 : 0x3E8E54); g.box(.36, 0, -.2, .14, .14, .3, 0x5A7A5E); };
V.stp = (g, s, D) => { ground(g, 1.94, 1.94, 0x9DAE72, M.LAWN); pool(g, -.48, -.48, .4, D, 0x7A8A5E); pool(g, .46, -.48, .4, D, 0x6FA08E); pool(g, .5, .42, .34, D, 0x5FB0BE); g.wall(-.5, 0, .46, .8, FH * 1.3, .5, 0xCFE0D2, M.WALL, .26); g.roof(-.5, FH * 1.2, .46, .8, .5, .04, 0xCFE0D2, ROOFC, D); if (!D) return; g.box(0, .05, -.48, .2, .05, .05, 0x3A6EA5); g.box(.46, .05, -.02, .05, .05, .16, 0x3A6EA5); tree(g, -.86, 0, .86, .8, s, 1, 0); tree(g, .86, 0, .86, .7, s + 1, 1, 1); };
V.etp = (g, s, D) => { ground(g, .96, .96, 0xB3AC98); for (let i = 0; i < 2; i++) pool(g, -.24, -.24 + i * .46, .19, D, i ? 0x5FB0BE : 0x7A6A4E); g.wall(.24, 0, -.14, .36, .34, .5, 0xBFD6CC, M.WALL, .25); g.flat(.06, -.39, .42, .11, .34, ROOFC); if (!D) return; g.cyl(.22, 0, .3, .09, .09, .32, 8, 0xD4D8D6); g.box(0, .1, .3, .3, .03, .03, 0x3A6EA5); };

V.clinic = (g, s, D) => { ground(g, .96, .96, 0xC9C6BC); g.wall(0, 0, -.1, .82, FH * 2 + .06, .66, WHITE, M.WALL, .22); g.roof(0, FH * 2, -.1, .82, .66, .06, WHITE, ROOFC, D); g.box(0, FH * .94, -.1, .84, .05, .68, 0x3C9A8C); if (!D) return; plus(g, .22, FH * 1.55, .24, .16); g.box(-.12, .2, .3, .34, .02, .18, 0x3C9A8C); door(g, -.12, .235, .16, .19, 0x7FB4C4); car(g, .3, .36, 1.57, WHITE); plant(g, -.38, 0, .38, s); tank(g, -.26, FH * 2, -.26); };
V.hosp = (g, s, D) => { ground(g, 1.94, 1.94, 0xC4C2BA); const h = FH * 5; g.wall(-.1, 0, -.34, 1.6, h + .08, .84, WHITE, M.WALL, .2); g.roof(-.1, h, -.34, 1.6, .84, .08, WHITE, ROOFC, D); g.wall(.5, 0, .34, .7, FH * 3, .56, 0xE4EEF0, M.GLASS, .2); g.flat(.15, .06, .85, .62, FH * 3, 0xD5D6D0); for (let i = 1; i < 5; i += 2) g.box(-.1, i * FH - .02, -.34, 1.62, .05, .86, 0x3C9A8C); if (!D) return; plus(g, -.5, h - .22, .1, .34); g.box(-.4, .26, .3, .6, .03, .4, 0x3C9A8C); for (let i = 0; i < 2; i++) { car(g, -.62 + i * .3, .46, 0, WHITE); } g.cyl(-.1, h, -.34, .2, .2, .02, 14, 0x5A6A70); tank(g, .5, h, -.6); tank(g, .36, h, -.6); for (let i = 0; i < 4; i++) tree(g, -.86 + i * .3, 0, .86, .7, s + i, 1, i & 1); };
V.school = (g, s, D) => { ground(g, 1.94, .96, 0xCBB489, M.SAND); const c = 0xF0D48A, t = 0xB24A3A; g.wall(-.1, 0, -.2, 1.6, FH * 2 + .06, .42, c, M.WALL, .2); g.roof(-.1, FH * 2, -.2, 1.6, .42, .06, c, ROOFC, D); g.wall(-.1, 0, -.1, .34, FH * 2.6, .5, 0xF4E3B4, M.PLAIN, .3); g.gable(-.1, FH * 2.6, -.1, .4, .12, .54, t, M.TIN, c); g.box(-.1, FH - .02, .015, 1.62, .04, .02, t); if (!D) return; g.side(-.18, .155, -.02, .155, FH * 1.6, FH * 2.2, 0, 1, WHITE, M.CLOCK, 1, 1, 0, 1, 0, 1.333); door(g, -.1, .153, .14, .2, t); g.box(.82, 0, .3, .012, .55, .012, WHITE); g.box(.88, .46, .3, .12, .07, .008, 0xE8A23A); car(g, -.7, .3, 1.57, 0xE8B92E); car(g, -.68, .3, 1.57, 0xE8B92E); g.box(.4, .1, .28, .02, .16, .02, 0x355C8C); g.box(.6, .1, .28, .02, .16, .02, 0x355C8C); g.box(.5, .26, .28, .24, .02, .02, 0x355C8C); tree(g, .84, 0, -.3, .9, s, 1, 0); tree(g, -.9, 0, .02, .8, s + 1, 1, 2); };
V.college = (g, s, D) => { ground(g, 1.94, 1.94, 0x9DB06A, M.LAWN); const c = 0xD9A886, t = 0xF3EBDC; g.wall(0, 0, -.6, 1.8, FH * 3 + .06, .46, c, M.WALL, .2); g.roof(0, FH * 3, -.6, 1.8, .46, .06, c, ROOFC, D); for (const x of [-.72, .72]) { g.wall(x, 0, .0, .38, FH * 2 + .05, .84, c, M.WALL, .2); g.roof(x, FH * 2, 0, .38, .84, .05, c, ROOFC, D); } g.wall(0, 0, -.44, .5, FH * 3.4, .5, t, M.ARCH, .17); g.gable(0, FH * 3.4, -.44, .54, .16, .54, 0xB24A3A, M.TIN, t); if (!D) return; for (let i = 0; i < 4; i++) g.cyl(-.18 + i * .12, 0, -.14, .02, .018, FH * 1.6, 6, t); g.box(0, FH * 1.6, -.14, .5, .04, .1, t); g.flat(-.1, -.1, .1, .96, .018, 0xCFC4AC, M.PAVE); for (const x of [-.34, .34]) { tree(g, x, 0, .3, 1, s, 1, 0); tree(g, x, 0, .76, .8, s + 1, 1, 2); } g.lathe(0, .0, .34, [[.14, 0], [.14, .05], [.1, .05], [.04, .12], [0, .22]], 8, 0xD9D5CB); };
V.chowki = (g, s, D) => { ground(g, .96, .96, 0xBDB6A6); g.wall(0, 0, -.14, .72, FH * 1.3, .52, 0xF1E6CF, M.WALL, .25); g.roof(0, FH * 1.2, -.14, .72, .52, .05, 0xF1E6CF, ROOFC, D); g.box(0, FH * .8, -.14, .74, .05, .54, 0xB8322E); g.box(0, FH * .8 + .05, -.14, .74, .05, .54, 0x27508C); if (!D) return; door(g, 0, .123, .12, .19, 0x27508C); g.box(0, .21, .2, .3, .02, .16, 0x27508C); for (let i = 0; i < 2; i++) { const x = -.28 + i * .44; g.box(x, .06, .38, .24, .06, .012, 0xE8C22E); g.box(x - .1, 0, .38, .015, .12, .03, STEEL); g.box(x + .1, 0, .38, .015, .12, .03, STEEL); } g.box(.32, FH * 1.3, -.3, .012, .4, .012, STEEL); };
V.thana = (g, s, D) => { ground(g, 1.94, .96, 0xBDB6A6); g.wall(-.1, 0, -.16, 1.5, FH * 2 + .06, .5, 0xF1E6CF, M.WALL, .22); g.roof(-.1, FH * 2, -.16, 1.5, .5, .06, 0xF1E6CF, ROOFC, D); g.box(-.1, FH - .04, -.16, 1.52, .045, .52, 0xB8322E); g.box(-.1, FH + .005, -.16, 1.52, .045, .52, 0x27508C); if (!D) return; g.box(-.1, .24, .22, .5, .03, .28, 0x27508C); door(g, -.1, .094, .18, .2, 0x7A4B36); car(g, .56, .28, 1.57, 0xE8E2D0); car(g, -.66, .28, 1.57, 0x27508C); g.box(.72, FH * 2, -.3, .02, .7, .02, STEEL); g.box(.72, FH * 2 + .68, -.3, .03, .03, .03, 0xE0403A, M.LAMP); tree(g, .88, 0, .3, .8, s, 1, 0); };
V.fire = (g, s, D) => { ground(g, 1.94, .96, 0xB0AAA0); g.wall(-.16, 0, -.14, 1.4, FH * 1.9, .58, 0xEADFC8, M.WALL, .25); g.roof(-.16, FH * 1.8, -.14, 1.4, .58, .05, 0xEADFC8, ROOFC, D); g.wall(.72, 0, -.2, .3, FH * 4.6, .3, 0xB8322E, M.ARCH, .28); g.gable(.72, FH * 4.6, -.2, .36, .12, .36, 0x7A2A26, M.TIN, 0xB8322E); for (let i = 0; i < 3; i++) g.side(-.78 + i * .44, .153, -.4 + i * .44, .153, 0, FH * 1.2, 0, 1, 0xC2322C, M.TIN, .85, 1, 0, .4, 0, 1); if (!D) return; g.box(-.6, .03, .34, .15, .13, .36, 0xC2322C); g.box(-.6, .16, .34, .06, .03, .34, 0xD9D5CB); g.box(-.16, .03, .34, .15, .13, .36, 0xC2322C); g.box(-.16, FH * 1.3, .16, 1.38, .06, .02, 0xC2322C); };
V.gau = (g, s, D) => { ground(g, 1.94, .96, 0xC2A978, M.SAND); for (const z of [-.3]) { for (let i = 0; i < 5; i++) g.box(-.8 + i * .4, 0, z - .1, .03, .3, .03, WOOD); for (let i = 0; i < 5; i++) g.box(-.8 + i * .4, 0, z + .24, .03, .26, .03, WOOD); g.q(g.v(-.92, .26, z + .32, 0, .97, .24, 0xB98A55, .95, M.TIN, 0, 0), g.v(.92, .26, z + .32, 0, .97, .24, 0xB98A55, .95, M.TIN, 1.8, 0), g.v(.92, .38, z - .18, 0, .97, .24, 0xB98A55, 1.05, M.TIN, 1.8, .5), g.v(-.92, .38, z - .18, 0, .97, .24, 0xB98A55, 1.05, M.TIN, 0, .5)); } g.lathe(.74, 0, .3, [[.16, 0], [.15, .1], [.06, .2], [0, .24]], 8, 0xD9B45A); if (!D) return; for (let i = 0; i < 6; i++) cowM(g, -.72 + i * .26, .14 + (i & 1) * .18, i * 1.1, s + i); g.box(-.1, 0, .42, 1.0, .06, .07, 0xB9B2A2); fence(g, 1.92, .94, 0xA98A5E, .08, .4); };
const cowM = X.cowM = (g, x, z, a, s) => { const c = g.c, q = g.s, ox = g.ox, oz = g.oz; g.ox = ox + x * c + z * q; g.oz = oz - x * q + z * c; g.turn(Math.atan2(q, c) + a); const k = P([0xF1ECE0, 0xE6D6BC, 0x9C6B45, 0xF6F3EC], s); g.box(0, .055, 0, .06, .06, .14, k, 0, .85); g.box(0, .09, .09, .035, .04, .05, k); for (const i of [-1, 1]) { g.box(i * .02, 0, .05, .014, .06, .014, k); g.box(i * .02, 0, -.05, .014, .06, .014, k); g.box(i * .016, .13, .085, .006, .025, .006, 0x6B6257); } g.c = c; g.s = q; g.ox = ox; g.oz = oz; };
V.depot = (g, s, D) => { ground(g, 1.94, .96, 0x9A958C); g.wall(-.66, 0, -.16, .5, FH * 2, .5, 0xDCE4E2, M.WALL, .22); g.flat(-.91, -.41, -.41, .09, FH * 2, ROOFC); for (const x of [-.24, .8]) { g.box(x, 0, -.32, .035, .44, .035, STEEL); g.box(x, 0, .2, .035, .44, .035, STEEL); } g.box(.28, .44, -.06, 1.16, .03, .66, 0x2F7F86, M.TIN); if (!D) return; for (let i = 0; i < 3; i++) { const x = 0 + i * .27; g.box(x, .04, -.06, .17, .2, .6, i === 1 ? 0xE2842B : 0x2F7F86, 0, .85, WHITE); g.side(x - .085, .243, x + .085, .243, .12, .2, 0, 1, 0x26343C, 0, 1, 1, 0, 1, 0, 1); } sign(g, -.66, FH * 1.4, .1, .44, .1, s); };

/* Parks and places */
const bench = (g, x, z, r) => { const w = r ? .03 : .14, d = r ? .14 : .03; g.box(x, .03, z, w, .012, d, WOOD); };
V.park = (g, s, D) => { ground(g, .98, .98, 0x86AE52, M.LAWN); g.flat(-.06, -.49, .06, .49, .018, 0xD5C6A4, M.PAVE); tree(g, -.28, 0, -.26, 1.05, s, D, 0); tree(g, .3, 0, .24, .9, s + 3, D, 2); if (!D) return; tree(g, .3, 0, -.3, .75, s + 5, 1, 3); bench(g, -.14, .1, 1); bench(g, .14, -.08, 1); g.flat(-.4, .16, -.16, .38, .02, 0xD9506B, M.FLOWER); g.box(.0, .0, 0, .04, .02, .04, CONC); lampP(g, -.1, .42, .34); g.box(-.36, 0, .02, .02, .16, .02, 0xC2336B); g.box(-.36, .15, -.06, .06, .012, .18, 0xE2A02B); };
V.garden = (g, s, D) => { ground(g, 1.96, 1.96, 0x7FAA4C, M.LAWN); g.flat(-.09, -.98, .09, .98, .018, 0xD5C6A4, M.PAVE); g.flat(-.98, -.09, .98, .09, .019, 0xD5C6A4, M.PAVE); g.cyl(0, .01, 0, .36, .36, .012, D ? 18 : 8, 0xD5C6A4, 0, 1); pool(g, 0, 0, .24, D, 0x62B4C6); g.lathe(0, .06, 0, [[.03, 0], [.03, .16], [.11, .19], [.02, .2], [.02, .3], [.06, .32], [0, .34]], D ? 10 : 5, 0xE8E2D4); for (let i = 0; i < 4; i++) { const x = i & 1 ? .6 : -.6, z = i & 2 ? .6 : -.6; tree(g, x * 1.25, 0, z * 1.25, 1, s + i, D, i & 1 ? 2 : 0); if (D) { g.flat(x - .16, z - .16, x + .16, z + .16, .02, [0xE0607C, 0xE8B23A, 0xB06CC0, 0xE8743A][i], M.FLOWER); g.box(x, 0, z + .19, .38, .05, .03, 0x4F7A38); g.box(x, 0, z - .19, .38, .05, .03, 0x4F7A38); bench(g, x * .5, z * .3, 0); lampP(g, x * .28, z * .9, .36); } } };
V.maidan = (g, s, D) => { ground(g, 1.96, 1.96, 0xA9A85C, M.LAWN); g.cyl(0, 0, 0, .86, .86, .016, D ? 24 : 12, 0x9DB25A, M.LAWN, 1); g.flat(-.07, -.34, .07, .34, .022, 0xD8BE8C, M.PAVE); if (!D) return; for (const z of [-.3, .3]) for (let i = -1; i < 2; i++) g.box(i * .014, .02, z, .006, .07, .006, WHITE); g.box(0, 0, -.93, .4, .2, .02, WHITE); for (let i = 0; i < 9; i++) person(g, [0, .03, .4, -.5, .6, -.3, .2, -.62, .1][i], [.24, -.26, .5, .3, -.1, -.6, .8, -.2, -.36][i], s + i); tree(g, -.86, 0, .86, 1.1, s, 1, 0); tree(g, .86, 0, .84, 1, s + 1, 1, 0); tree(g, .88, 0, -.86, .9, s + 2, 1, 2); };
const person = X.personM = (g, x, z, s) => { const c = P(CLOTH, s); g.box(x, 0, z, .026, .05, .02, 0x3E4248); g.box(x, .05, z, .036, .06, .024, c); g.box(x, .112, z, .022, .026, .022, 0x8A5A3C); };
const pennant = (g, x, y, z, h, c) => { g.box(x, y, z, .01, h, .01, 0xC9A24A); g.tri(g.v(x, y + h, z, 0, 0, 1, c, 1, 0, 0, 0, .2), g.v(x, y + h - .09, z, 0, 0, 1, c, 1, 0, 0, 0, .2), g.v(x + .15, y + h - .05, z, 0, 0, 1, c, 1, 0, 0, 0, .9)); g.tri(g.v(x, y + h, z, 0, 0, -1, c, 1, 0, 0, 0, .2), g.v(x + .15, y + h - .05, z, 0, 0, -1, c, 1, 0, 0, 0, .9), g.v(x, y + h - .09, z, 0, 0, -1, c, 1, 0, 0, 0, .2)); };
const onion = (g, x, y, z, r, c, D, gold) => { g.lathe(x, y, z, [[r * .8, 0], [r * .98, r * .3], [r, r * .55], [r * .82, r * .95], [r * .4, r * 1.3], [r * .08, r * 1.55], [0, r * 1.75]], D ? 12 : 6, c, 0, .82); if (D) { g.cyl(x, y + r * 1.6, z, .012, .006, r * .7, 5, gold || 0xD9A93A); } };
V.mandir = (g, s, D) => { ground(g, .98, .98, 0xD9D0BE); const c = 0xF6F1E6; g.box(0, 0, 0, .86, .07, .86, 0xE6DCC8); g.wall(0, .07, .08, .56, .3, .44, c, M.ARCH, .18); g.lathe(0, .37, .1, [[.24, 0], [.2, .12], [.1, .2], [0, .23]], D ? 4 : 4, c); const sp = [[.23, 0], [.24, .22], [.21, .46], [.15, .68], [.08, .82], [.1, .85], [.07, .9], [0, .93]]; g.box(0, .07, -.22, .44, .3, .4, c, 0, .8); g.lathe(0, .37, -.22, sp, D ? 12 : 6, c, 0, .8); if (!D) return; for (const x of [-.24, .24]) g.lathe(x, .37, -.1, sp.map(p => [p[0] * .38, p[1] * .5]), 8, c); g.lathe(0, 1.28, -.22, [[.02, 0], [.035, .03], [.01, .06], [0, .09]], 6, 0xD9A93A); pennant(g, .02, 1.3, -.22, .22, 0xE8842B); for (let i = 0; i < 3; i++) g.box(0, 0, .46 + i * .0, .3 + i * .08, .06 - i * .02, .06 + i * .05, 0xE6DCC8); plant(g, -.4, 0, .42, s); plant(g, .4, 0, .42, s + 1); };
V.masjid = (g, s, D) => { ground(g, .98, .98, 0xD5D6CC); const c = 0xF3F4EC, t = 0x3F8C6A; g.wall(0, 0, -.14, .72, .44, .5, c, M.ARCH, .18); g.flat(-.36, -.39, .36, .11, .44, c); g.box(0, .42, -.14, .75, .035, .53, t); onion(g, 0, .46, -.14, .19, c, D); if (D) { onion(g, -.25, .46, -.14, .09, c, D); onion(g, .25, .46, -.14, .09, c, D); } for (const x of [-.41, .41]) { g.cyl(x, 0, .14, .045, .036, .86, D ? 8 : 5, c, 0, 1); if (D) { g.cyl(x, .5, .14, .058, .058, .03, 8, t); g.cyl(x, .84, .14, .06, .06, .03, 8, t); } onion(g, x, .87, .14, .045, c, D); } if (!D) return; g.box(0, 0, .3, .5, .02, .3, 0xE6E4D6); g.box(0, .01, .34, .16, .02, .12, 0x62B4C6, M.POOL); plant(g, -.24, 0, .42, s); plant(g, .24, 0, .42, s + 1); };
V.gurudwara = (g, s, D) => { ground(g, .98, .98, 0xE6E0D0); const c = 0xF8F5EC, au = 0xE0AE3C; g.wall(0, 0, -.08, .72, .5, .58, c, M.ARCH, .18); g.flat(-.36, -.37, .36, .21, .5, c); g.box(0, .48, -.08, .75, .035, .61, 0xE9DFC6); onion(g, 0, .54, -.08, .2, au, D, au); for (const x of [-.32, .32]) for (const z of [-.32, .16]) { if (!D && z < 0) continue; g.cyl(x, .5, z, .05, .05, .07, 6, c); onion(g, x, .57, z, .055, au, D, au); } if (!D) return; g.box(.42, 0, .4, .02, 1.25, .02, 0xE8842B); g.box(.42, 1.25, .4, .04, .06, .04, au); pennant(g, .42, 1.05, .4, .2, 0xE8842B); g.box(0, 0, .32, .36, .04, .2, 0xE9DFC6); };
V.church = (g, s, D) => { ground(g, .98, .98, 0x93AC66, M.LAWN); const c = 0xB4664C, w = 0xEFE4CE; g.wall(.06, 0, -.1, .44, .36, .72, c, M.ARCH, .18); const o = [g.c, g.s]; g.turn(Math.atan2(o[1], o[0]) - Math.PI / 2); g.gable(-.1, .36, -.06, .74, .24, .48, 0x6A5A52, M.TIN, c); g.c = o[0]; g.s = o[1]; g.wall(-.26, 0, .24, .24, .78, .24, c, M.ARCH, .22); g.box(-.26, .78, .24, .27, .03, .27, w); g.lathe(-.26, .81, .24, [[.17, 0], [0, .46]], 4, 0x6A5A52); if (!D) return; g.box(-.26, 1.27, .24, .01, .12, .01, w); g.box(-.26, 1.33, .24, .06, .01, .01, w); g.box(.06, .34, .265, .46, .03, .02, w); door(g, .06, .264, .13, .2, 0x5A3A28); tree(g, .38, 0, .36, .8, s, 1, 1); tree(g, .4, 0, -.38, .8, s + 1, 1, 0); g.flat(.0, .26, .12, .49, .018, 0xD5C6A4, M.PAVE); };
V.chaat = (g, s, D) => { ground(g, 1.94, .96, 0xC2B49C); const U1 = [0xE2433A, 0xF0B428, 0x2F8F8A, 0xD8456F, 0x3E8E54, 0xF07B2A]; for (let i = 0; i < 6; i++) { const x = -.8 + i * .32, z = i & 1 ? .16 : -.2, c = U1[i]; g.box(x, .05, z, .2, .1, .12, P([0xE9DFC9, 0x9CC4DA, 0xF2C9A0], i)); g.cyl(x, 0, z, .008, .008, .3, 4, STEEL, 0, 0); g.lathe(x, .27, z, [[.17, 0], [.08, .06], [0, .09]], D ? 8 : 5, c, M.AWN, .95); if (D) { person(g, x - .06, z + .13, s + i * 3); person(g, x + .07, z + .16, s + i * 5); g.box(x, .15, z, .06, .03, .05, 0xD9902F); } } if (!D) return; for (const z of [-.44, .44]) { for (let i = 0; i < 3; i++) g.box(-.9 + i * .9, 0, z, .015, .5, .015, STEEL); for (let i = 0; i < 12; i++) g.box(-.85 + i * .155, .44 + Math.abs(i % 6 - 2.5) * .012, z, .02, .02, .02, 0xFFD27A, M.LAMP); } };
V.ghanta = (g, s, D) => { ground(g, .98, .98, 0xCDBFA6); const c = 0xC27A54, w = 0xF0E4CC; g.box(0, 0, 0, .7, .08, .7, 0xD9CDB4); g.wall(0, .08, 0, .46, .62, .46, c, M.ARCH, .23); g.box(0, .7, 0, .52, .05, .52, w); g.wall(0, .75, 0, .38, .68, .38, c, M.ARCH, .19); g.box(0, 1.43, 0, .44, .05, .44, w); g.wall(0, 1.48, 0, .34, .36, .34, w, M.CLOCK, .4, .95); g.box(0, 1.84, 0, .42, .05, .42, c); g.wall(0, 1.89, 0, .24, .2, .24, c, M.ARCH, .12); onion(g, 0, 2.09, 0, .15, w, D); if (!D) return; for (const x of [-.18, .18]) for (const z of [-.18, .18]) onion(g, x, 1.89, z, .04, w, D); for (let i = 0; i < 4; i++) { const a = i * 1.5708 + .785; plant(g, Math.cos(a) * .52, 0, Math.sin(a) * .52, s + i); } };
V.mill = (g, s, D) => { ground(g, 2.96, 1.96, 0x93AC66, M.LAWN); const c = 0xA94F3A, w = 0xEBDCC0; g.wall(-.2, 0, -.3, 2.2, FH * 3, .9, c, M.ARCH, .2); g.saw(-.2, FH * 3, -.3, 2.2, .18, .9, 8, 0x8F8A84, 0xBFD0D2); g.box(-.2, FH * 3 - .05, .16, 2.22, .05, .02, w); g.wall(1.08, 0, .1, .42, 1.5, .42, c, M.ARCH, .2); g.box(1.08, 1.5, .1, .48, .05, .48, w); g.wall(1.08, 1.55, .1, .36, .34, .36, w, M.CLOCK, .4, .95); g.lathe(1.08, 1.89, .1, [[.28, 0], [.22, .12], [.03, .4], [0, .5]], D ? 8 : 4, 0x5E6A66); g.lathe(-1.24, 0, -.7, [[.11, 0], [.075, 2.4], [.095, 2.44], [.09, 2.5]], D ? 10 : 6, 0xB0573F); if (!D) return; g.flat(-.2, .16, .1, .98, .018, 0xD5C6A4, M.PAVE); for (let i = 0; i < 6; i++) tree(g, -1.3 + i * .5 + (i > 2 ? .2 : 0), 0, .72, .9, s + i, 1, i % 3); g.flat(-1.1, .4, -.5, .54, .02, 0xE0607C, M.FLOWER); g.flat(.4, .4, .9, .54, .02, 0xE8B23A, M.FLOWER); };
V.zoo = (g, s, D) => { ground(g, 3.98, 3.98, 0x6E9A48, M.LAWN); g.lathe(.5, .0, -.3, [[.95, .015], [.9, .02], [0, .02]], 16, 0x4F97A0, M.POOL, 1, 1.1, .7); g.flat(-.1, .6, .1, 1.98, .02, 0xD5C6A4, M.PAVE); g.flat(-1.5, .6, 1.5, .78, .021, 0xD5C6A4, M.PAVE); for (let i = 0; i < 46; i++) { const x = (R(s, i) - .5) * 3.7, z = (R(s, i + 60) - .5) * 3.7; if (Math.hypot((x - .5) / 1.15, (z + .3) / .75) < 1 || (z > .5 && z < .86) || Math.abs(x) < .16 && z > .4) continue; if (!D && i & 1) continue; tree(g, x, 0, z, 1 + R(s, i + 9) * .5, s + i, D && i < 40 ? 1 : 0, [0, 0, 1, 2, 3][i % 5]); } g.box(-.32, 0, 1.92, .16, .4, .16, 0xB4664C); g.box(.32, 0, 1.92, .16, .4, .16, 0xB4664C); g.box(0, .4, 1.92, .84, .12, .16, 0xEBDCC0); if (!D) return; sign(g, 0, .41, 2.0, .6, .1, 3); fence(g, 3.94, 3.94, 0x8A7A5E, .08, .6); };
V.stadium = (g, s, D) => { ground(g, 3.96, 2.96, 0xBDB6A6); const n = D ? 32 : 16; g.lathe(0, 0, 0, [[1.38, 0], [1.42, .5], [1.4, .56], [1.0, .16], [.98, .1]], n, 0xD9D3C6, 0, .75, 1.32, 1); g.lathe(0, .0, 0, [[1.36, .53], [1.18, .345]], n, 0x2F62A0, 0, 1, 1.32, 1); g.lathe(0, .0, 0, [[1.18, .35], [1.01, .175]], n, 0xE2842B, 0, 1, 1.32, 1); g.lathe(0, .02, 0, [[1.0, 0], [0, .001]], n, 0x7FAE4A, M.LAWN, 1, 1.32, 1); g.flat(-.05, -.2, .05, .2, .03, 0xD8BE8C, M.PAVE); g.box(0, .5, -1.32, 1.5, .3, .22, 0xE8E2D4); g.box(0, .8, -1.24, 1.6, .03, .5, 0x2F7F86); for (const x of [-1.7, 1.7]) for (const z of [-1.2, 1.2]) { g.cyl(x, 0, z, .04, .025, 1.7, 5, STEEL, 0, 0); g.box(x, 1.7, z, .34, .2, .04, 0xFFF6DC, M.LAMP); } if (!D) return; for (let i = 0; i < 11; i++) person(g, (R(s, i) - .5) * 1.7, (R(s, i + 20) - .5) * 1.2, s + (i & 1)); };
V.gol = (g, s, D) => { ground(g, 2.96, 2.96, 0xC4BEB2); const n = D ? 28 : 14; g.lathe(0, 0, 0, [[1.16, 0], [1.16, .3]], n, 0xD9D3C6, M.SHOP, .8); g.lathe(0, .3, 0, [[1.22, 0], [1.26, .1], [1.22, .2]], n, 0xE8E2D4, 0, .9); g.lathe(0, .5, 0, [[1.18, 0], [1.18, .8]], n, 0xAFC6D0, M.GLASS, .85); g.lathe(0, 1.3, 0, [[1.22, 0], [1.24, .1], [1.1, .12], [.8, .13]], n, 0xE8E2D4, 0, .95); g.lathe(0, 1.42, 0, [[.8, 0], [.66, .18], [.36, .3], [0, .35]], n, 0xA8C8D4, M.GLASS, .95); g.lathe(0, .36, 0, [[1.265, 0], [1.265, .06]], n, 0xFF5E8A, M.NEON, 1); if (!D) return; g.lathe(0, 1.32, 0, [[1.25, 0], [1.25, .06]], n, 0x4FC3D9, M.NEON, 1); sign(g, 0, .9, 1.2, .9, .22, 4); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + .5; tree(g, Math.cos(a) * 1.42, 0, Math.sin(a) * 1.42, .8, s + i, 1, 1); } for (let i = 0; i < 8; i++) person(g, -.7 + i * .2, 1.34 + (i & 1) * .07, s + i * 3); };
V.inst = (g, s, D) => { ground(g, 2.96, 2.96, 0x86AE52, M.LAWN); const c = 0xC9785A, w = 0xE6E0D2; g.wall(0, 0, -.7, 1.5, FH * 4, .8, w, M.GLASS, .2); g.flat(-.75, -1.1, .75, -.3, FH * 4, ROOFC); g.box(0, FH * 4, -.7, 1.7, .08, 1.0, w); for (const x of [-1.05, 1.05]) { g.wall(x, 0, .1, .5, FH * 3, 1.5, c, M.BRICK, .2); g.roof(x, FH * 3, .1, .5, 1.5, .05, c, ROOFC, D); } g.box(0, .0, .3, 1.0, .03, .7, 0x4FA3B5, M.POOL); if (!D) return; for (let i = 0; i < 6; i++) g.box(-.7 + i * .28, 0, -.24, .05, FH * 4, .05, w); g.flat(-.1, .7, .1, 1.48, .02, 0xD5C6A4, M.PAVE); for (let i = 0; i < 6; i++) tree(g, -1.2 + i * .48, 0, 1.2, .9, s + i, 1, i % 4); for (let i = 0; i < 4; i++) g.box(-.45 + i * .3, FH * 4 + .08, -.7, .24, .02, .5, 0x24364A, M.SOLAR); g.lathe(0, .03, .3, [[.12, 0], [.04, .3], [.1, .42], [0, .5]], 5, 0xD9D5CB); };
V.station = (g, s, D) => {
  ground(g, 7.98, 4.98, 0xB9AE9C); const c = 0xC4614A, w = 0xF4EAD6, z = -.15;      // a brick and cream terminus, own design
  g.wall(0, 0, z, 6.6, FH * 2.2, 1.3, c, M.ARCH, .27); g.roof(0, FH * 2.1, z, 6.6, 1.3, .06, w, ROOFC, D); g.box(0, FH * 1.06, z, 6.64, .05, 1.34, w); g.box(0, FH * 2.12, z, 6.64, .06, 1.34, w);
  g.wall(0, 0, z + .1, 1.7, FH * 3.2, 1.5, c, M.ARCH, .28); g.flat(-.85, z - .65, .85, z + .85, FH * 3.2, ROOFC); g.box(0, FH * 3.2, z + .1, 1.76, .06, 1.56, w); g.lathe(0, FH * 3.2 + .06, z + .1, [[.56, 0], [.56, .12], [.54, .14], [.46, .38], [.24, .56], [.06, .62], [.05, .72], [0, .82]], D ? 18 : 9, w, 0, .85);
  for (const x of [-.78, .78]) { g.wall(x, FH * 3.2, z + .78, .22, .3, .22, c, M.ARCH, .2); onion(g, x, FH * 3.2 + .3, z + .78, .1, w, D); } for (const x of [-3.2, 3.2]) { g.wall(x, 0, z, .52, FH * 3.1, 1.42, c, M.ARCH, .26); g.flat(x - .26, z - .71, x + .26, z + .71, FH * 3.1, ROOFC); onion(g, x, FH * 3.1, z, .2, w, D); }
  g.box(0, 0, -1.9, 7.9, .06, .9, 0xC9C0AE); for (let i = 0; i < 10; i++) { g.box(-3.6 + i * .8, .06, -1.9, .035, .44, .035, 0x5E7C78); } g.q(g.v(-3.95, .5, -1.4, 0, .98, .18, 0xA8605A, .95, M.TIN, 0, 0), g.v(3.95, .5, -1.4, 0, .98, .18, 0xA8605A, .95, M.TIN, 7.9, 0), g.v(3.95, .6, -1.9, 0, .98, .18, 0xA8605A, 1.05, M.TIN, 7.9, .5), g.v(-3.95, .6, -1.9, 0, .98, .18, 0xA8605A, 1.05, M.TIN, 0, .5)); g.q(g.v(3.95, .5, -2.4, 0, .98, -.18, 0xA8605A, .95, M.TIN, 0, 0), g.v(-3.95, .5, -2.4, 0, .98, -.18, 0xA8605A, .95, M.TIN, 7.9, 0), g.v(-3.95, .6, -1.9, 0, .98, -.18, 0xA8605A, 1.05, M.TIN, 7.9, .5), g.v(3.95, .6, -1.9, 0, .98, -.18, 0xA8605A, 1.05, M.TIN, 0, .5));
  if (!D) return; g.side(-.2, z + .853, .2, z + .853, FH * 2.3, FH * 2.3 + .28, 0, 1, w, M.CLOCK, 1, 1, 0, 1, 0, 1.333); for (const x of [-2.6, 2.6]) { g.box(x, .06, -1.62, .02, .3, .02, 0x4A5258); g.box(x, .3, -1.62, .56, .16, .02, 0xF2C200); }
  for (let i = 0; i < 9; i++) car(g, -3.4 + i * .5 + (i > 3 ? 1.6 : 0), 1.86, 0, P([0x3E8E54, 0xE8B92E, WHITE, 0x3E8E54, 0x3E4A54], i)); for (let i = 0; i < 24; i++) person(g, (R(s, i) - .5) * 7, i & 1 ? 1.0 + R(s, i + 40) * .6 : -1.85 + R(s, i + 40) * .3, s + i); for (let i = 0; i < 6; i++) tree(g, -3.6 + i * 1.44, 0, 2.3, 1, s + i, 1, i & 1 ? 0 : 1); lampP(g, -1.4, 1.5, .6); lampP(g, 1.4, 1.5, .6);
};
X.V = V;

/* Any building by type and level, at the builder's current origin */
X.building = (g, ty, lvl, seed, D, state, prog, w, h) => {
  const k = globalThis.G.D.B[ty].k;
  if (state === 0 && ty < 4) return X.site(g, w, h, X.floors(ty, lvl, seed), prog, seed, D);
  if (state === 4) { ground(g, w * .96, h * .96, 0x4A423C); for (let i = 0; i < 5; i++) g.box((R(seed, i) - .5) * w * .7, 0, (R(seed, i + 7) - .5) * h * .7, .2, .05 + R(seed, i + 3) * .2, .12, 0x3A3430); return; }
  if (ty === 1) HM[lvl](g, seed, D); else if (ty === 2) SM[lvl](g, seed, D); else if (ty === 3) WM[lvl](g, seed, D); else if (V[k]) V[k](g, seed, D);
};
X.lampP = lampP; X.sign = sign; X.onion = onion;
})();
