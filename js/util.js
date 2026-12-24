'use strict';
/* Nagar: shared helpers. Every file adds to the one global, G. */
(function () {
const G = globalThis.G = globalThis.G || {};
const U = G.U = {};

U.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
U.sat = v => v < 0 ? 0 : v > 1 ? 1 : v;
U.lerp = (a, b, t) => a + (b - a) * t;
U.smooth = (a, b, v) => { const t = U.sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/* Integer hashing: the same inputs always give the same city details. */
U.hash = n => {
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return (n ^ (n >>> 16)) >>> 0;
};
U.h2 = (a, b) => U.hash(Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663));
U.h01 = (a, b) => U.h2(a, b) / 4294967296;
U.rng = seed => {
  let s = (seed >>> 0) || 1;
  return () => {
    s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
};
U.pick = (arr, n) => arr[(n >>> 0) % arr.length];

/* Smooth 2D value noise, used for trees and land. */
U.noise = (x, y, seed) => {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const s = seed | 0, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = U.h01(xi + s, yi), b = U.h01(xi + 1 + s, yi), c = U.h01(xi + s, yi + 1), d = U.h01(xi + 1 + s, yi + 1);
  return U.lerp(U.lerp(a, b, u), U.lerp(c, d, u), v);
};

/* Indian money: thousands, lakh, crore. */
U.money = (v, short) => {
  const neg = v < 0 ? '\u2212' : '', a = Math.abs(Math.round(v));
  if (a >= 1e7) return neg + '\u20b9' + trim(a / 1e7, 2) + ' Cr';
  if (a >= 1e5) return neg + '\u20b9' + trim(a / 1e5, a >= 1e6 ? 1 : 2) + ' L';
  if (short && a >= 1e4) return neg + '\u20b9' + Math.round(a / 1e3) + 'k';
  return neg + '\u20b9' + U.num(a);
};
const trim = (v, d) => { const s = v.toFixed(d); return s.indexOf('.') < 0 ? s : s.replace(/\.?0+$/, ''); };
/* 12,34,567 grouping */
U.num = v => {
  const s = String(Math.abs(Math.round(v)));
  let out = s.slice(-3), r = s.slice(0, -3);
  while (r.length) { out = r.slice(-2) + ',' + out; r = r.slice(0, -2); }
  return (v < 0 ? '\u2212' : '') + out;
};

/* 4x4 column-major matrices */
const M = U.M = {};
M.mul = (a, b, o = new Float32Array(16)) => {
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
};
M.persp = (fov, asp, n, f) => {
  const t = 1 / Math.tan(fov / 2), o = new Float32Array(16);
  o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f);
  return o;
};
M.ortho = (l, r, b, t, n, f) => {
  const o = new Float32Array(16);
  o[0] = 2 / (r - l); o[5] = 2 / (t - b); o[10] = 2 / (n - f); o[15] = 1;
  o[12] = (l + r) / (l - r); o[13] = (b + t) / (b - t); o[14] = (n + f) / (n - f);
  return o;
};
M.look = (e, c, up) => {
  let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2], l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
  let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
  l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx, o = new Float32Array(16);
  o[0] = xx; o[4] = xy; o[8] = xz; o[1] = yx; o[5] = yy; o[9] = yz; o[2] = zx; o[6] = zy; o[10] = zz; o[15] = 1;
  o[12] = -(xx * e[0] + xy * e[1] + xz * e[2]); o[13] = -(yx * e[0] + yy * e[1] + yz * e[2]); o[14] = -(zx * e[0] + zy * e[1] + zz * e[2]);
  return o;
};
M.inv = m => {
  const o = new Float32Array(16), a = m;
  const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4],
    b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6],
    b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12],
    b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
  let d = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06; d = 1 / d;
  o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * d; o[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * d;
  o[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * d; o[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * d;
  o[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * d; o[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * d;
  o[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * d; o[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * d;
  o[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * d; o[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * d;
  o[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * d; o[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * d;
  o[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * d; o[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * d;
  o[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * d; o[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * d;
  return o;
};
/* point by matrix, with perspective divide */
M.pt = (m, x, y, z) => {
  const w = m[3] * x + m[7] * y + m[11] * z + m[15] || 1e-6;
  return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, (m[2] * x + m[6] * y + m[10] * z + m[14]) / w, w];
};

/* Base64 for typed arrays, and a small run-length coder for saves. */
U.b64 = u8 => {
  let s = '';
  for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
  return btoa(s);
};
U.unb64 = s => { const b = atob(s), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o; };
U.rle = u8 => {
  const o = [];
  for (let i = 0; i < u8.length;) { let j = i; while (j < u8.length && u8[j] === u8[i] && j - i < 255) j++; o.push(j - i, u8[i]); i = j; }
  return U.b64(Uint8Array.from(o));
};
U.unrle = (s, n) => {
  const b = U.unb64(s), o = new Uint8Array(n); let k = 0;
  for (let i = 0; i + 1 < b.length; i += 2) { o.fill(b[i + 1], k, k + b[i]); k += b[i]; }
  if (k !== n) throw new Error('save layer has the wrong size');
  return o;
};
U.sum32 = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
U.esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
})();
