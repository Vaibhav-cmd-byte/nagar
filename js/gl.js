'use strict';
/* Nagar: the renderer. Hand-written WebGL2, no libraries. */
(function () {
const G = globalThis.G, { U, D, W, S, X, SH } = G, M = U.M, N = D.N, T = N * N;
const R = G.R = { q: 1, dpr: 1, stats: {} };
let gl, cv, prog = {}, chunks = [], tx = {}, sh = null, waterV = null, farV = null, quadV = null, instBuf, puffBuf, tileV, ghost = null, emptyV;
const INST = R.inst = {};              // kind -> {vao, n, data}
const MAXI = 420;

/* Quality: shadows, detail distance, resolution */
const QS = [{ n: 'Low', sh: 0, near: 20, dpr: 1, tap: 0 }, { n: 'Medium', sh: 1024, near: 34, dpr: 1.5, tap: 1 }, { n: 'High', sh: 2048, near: 56, dpr: 2, tap: 2 }];
R.QS = QS;

function compile(name, src) {
  const p = gl.createProgram(); const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); return o; };
  const a = mk(gl.VERTEX_SHADER, src[0]), b = mk(gl.FRAGMENT_SHADER, src[1]); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ': ' + (gl.getShaderInfoLog(a) || '') + (gl.getShaderInfoLog(b) || '') + (gl.getProgramInfoLog(p) || ''));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const f = gl.getActiveUniform(p, i), k = f.name.replace(/\[0\]$/, ''); u[k] = gl.getUniformLocation(p, f.name); }
  return { p, u };
}
const tex = (w, h, ifmt, fmt, type, filt, data) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data || null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
const cityAttribs = () => { gl.vertexAttribPointer(0, 4, gl.SHORT, false, 24, 0); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 24, 8); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 24, 12); gl.vertexAttribPointer(3, 2, gl.SHORT, false, 24, 16); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, false, 24, 20); for (let i = 0; i < 5; i++) gl.enableVertexAttribArray(i); };
const mesh = () => { const v = gl.createVertexArray(), b = gl.createBuffer(), i = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); cityAttribs(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i); gl.bindVertexArray(null); return { v, b, i, n: 0 }; };
const fill = (m, g) => { gl.bindVertexArray(m.v); gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(g.ab, 0, g.nv * 24), gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.ix.subarray(0, g.ni), gl.DYNAMIC_DRAW); m.n = g.ni; gl.bindVertexArray(null); };

R.init = canvas => {
  cv = canvas; gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false });
  if (!gl) return false; R.gl = gl;
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); R.lost = true; });
  cv.addEventListener('webglcontextrestored', () => { R.lost = false; setup(); W.dirty.fill(1); R.newMap(); });
  setup(); return true;
};
function setup() {
  const pv = gl.getExtension('WEBGL_provoking_vertex'); if (pv) pv.provokingVertexWEBGL(pv.FIRST_VERTEX_CONVENTION_WEBGL);      // much cheaper on Apple devices, same picture
  for (const k of ['city', 'depth', 'inst', 'instD', 'water', 'far', 'sky', 'puff', 'rain', 'tile']) prog[k] = compile(k, SH[k]);
  chunks = []; for (let z = 0; z < 8; z++) for (let x = 0; x < 8; x++) chunks.push({ x, z, near: mesh(), far: mesh(), dn: 1, df: 1, smoke: [], top: 2 });
  tx.tile = tex(N, N, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR); tx.over = tex(N, N * 2, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR); tx.light = tex(N, N, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); tx.ao = tex(512, 512, gl.R8, gl.RED, gl.UNSIGNED_BYTE, gl.LINEAR, new Uint8Array(262144).fill(255)); tx.riv = tex(256, 256, gl.R8, gl.RED, gl.UNSIGNED_BYTE, gl.LINEAR); tx.mask = tex(N, N, gl.R8, gl.RED, gl.UNSIGNED_BYTE, gl.LINEAR);
  farV = gl.createVertexArray(); gl.bindVertexArray(farV); let b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); const e = 1400; gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-e, e, e, e, e, -e, -e, e, e, -e, -e, -e]), gl.STATIC_DRAW); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.enableVertexAttribArray(0);
  emptyV = gl.createVertexArray();
  waterV = { v: gl.createVertexArray(), b: gl.createBuffer(), n: 0 }; gl.bindVertexArray(waterV.v); gl.bindBuffer(gl.ARRAY_BUFFER, waterV.b); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.enableVertexAttribArray(0);
  tileV = { v: gl.createVertexArray(), b: gl.createBuffer(), n: 0 }; gl.bindVertexArray(tileV.v); gl.bindBuffer(gl.ARRAY_BUFFER, tileV.b); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12); gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1);
  quadV = gl.createVertexArray(); gl.bindVertexArray(quadV); b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.enableVertexAttribArray(0);
  puffBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, puffBuf); gl.bufferData(gl.ARRAY_BUFFER, 2600 * 48, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) { gl.vertexAttribPointer(5 + i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(5 + i, 1); gl.enableVertexAttribArray(5 + i); }
  gl.bindVertexArray(null); ghost = mesh(); sh = null; for (const k in INST) buildInst(k, INST[k].g);
}
function buildInst(k, g) {
  const m = mesh(); fill(m, g); const ib = gl.createBuffer(); gl.bindVertexArray(m.v); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, MAXI * 32, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 2; i++) { gl.vertexAttribPointer(5 + i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(5 + i, 1); gl.enableVertexAttribArray(5 + i); } gl.bindVertexArray(null);
  INST[k] = Object.assign(INST[k] || {}, { m, ib, g, n: 0, d: new Float32Array(MAXI * 8) });
}
/* Register a moving model; draw() is a function that fills a Geo */
R.model = (k, draw) => { const g = new X.Geo(512); draw(g); INST[k] = { g }; buildInst(k, g); };
R.clearInst = () => { for (const k in INST) INST[k].n = 0; };
R.put = (k, x, y, z, a, r, g, b, ph) => { const i = INST[k]; if (!i || i.n >= MAXI) return; const o = i.n++ * 8, d = i.d; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = a; d[o + 4] = r; d[o + 5] = g; d[o + 6] = b; d[o + 7] = ph || 0; };

/* Puffs: smoke and glow. t: 0 soft, 1 kite */
const PF = new Float32Array(2600 * 12); let nA = 0, nB = 0; const PA = new Float32Array(1300 * 12), PB = new Float32Array(1300 * 12);
R.clearPuff = () => { nA = nB = 0; };
R.puff = (add, x, y, z, s, r, g, b, a, st, ang, flat, type) => { const A = add ? PA : PB; let n = add ? nA : nB; if (n >= 1300) return; if (add) nA++; else nB++; const o = n * 12; A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = s; A[o + 4] = r; A[o + 5] = g; A[o + 6] = b; A[o + 7] = a; A[o + 8] = st || 1; A[o + 9] = ang || 0; A[o + 10] = flat || 0; A[o + 11] = type || 0; };

/* ---------- Things that depend on the map ---------- */
R.newMap = () => {
  const N1 = N + 1, a = [], H = W.HC;
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const k = z * N1 + x, lake = W.kind[z * N + x] === 3 ? 1 : 0, lo = Math.min(H[k], H[k + 1], H[k + N1], H[k + N1 + 1]); if (!lake && lo > .27) continue;
    const c = [[x, z + 1], [x + 1, z + 1], [x + 1, z], [x, z + 1], [x + 1, z], [x, z]]; for (const p of c) a.push(p[0], H[p[1] * N1 + p[0]], p[1], lake);
  }
  gl.bindVertexArray(waterV.v); gl.bindBuffer(gl.ARRAY_BUFFER, waterV.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW); waterV.n = a.length / 4;
  const d = new Uint8Array(65536); for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) d[j * 256 + i] = U.clamp((W.riverSD((i + .5) * 1.5 - 128, (j + .5) * 1.5 - 128) + 8) / 32 * 255, 0, 255);
  gl.bindTexture(gl.TEXTURE_2D, tx.riv); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, d);
  const ray = new Float32Array(16); let q = 0; for (const [L, o] of [[W.map.road, 0], [W.map.rail, 2]]) { q = o; for (const l of L) for (const [e, f] of [[l[0], l[1]], [l[l.length - 1], l[l.length - 2]]]) { if (q >= o + 2 || !(e[0] <= 0 || e[1] <= 0 || e[0] >= N - 1 || e[1] >= N - 1)) continue; const dx = e[0] - f[0], dz = e[1] - f[1], n = Math.hypot(dx, dz); ray.set([e[0] + .5, e[1] + .5, dx / n, dz / n], q * 4); q++; } }
  R.ray = ray; const P = W.riv, m = P.length >> 1, fx = P[m + 4][0] - P[m - 4][0], fz = P[m + 4][1] - P[m - 4][1], n = Math.hypot(fx, fz) || 1; R.flow = [fx / n, fz / n];
  occ.fill(0); aoAll = true; R.sig = R.msig = ''; for (const c of chunks) c.dn = c.df = 1;
};

/* Soft contact shadow under everything that stands */
const occ = new Uint8Array(262144), aoT = new Uint8Array(262144), t1 = new Float32Array(100 * 100), t2 = new Float32Array(100 * 100); let aoAll = false;
function aoChunk(c) {
  const X0 = c.x * 64, Z0 = c.z * 64; for (let z = 0; z < 64; z++) occ.fill(0, (Z0 + z) * 512 + X0, (Z0 + z) * 512 + X0 + 64);
  for (let z = c.z * 16; z < c.z * 16 + 16; z++) for (let x = c.x * 16; x < c.x * 16 + 16; x++) {
    const t = z * N + x, b = W.bid[t] - 1; let v = 0, i0 = 0, i1 = 4;
    if (b >= 0) { const ty = W.bt[b]; v = W.bs[b] === 0 ? 90 : ty < 4 ? [0, 150, 205, 235, 255][W.bl[b]] : D.B[ty].val && !D.B[ty].jobs ? 40 : 190; } else if (W.tree[t]) v = 40 + W.tree[t] * 34; else if (W.met[t]) v = 90; else if (W.lev[t] === 1) v = 70;
    if (v) for (let j = i0; j < i1; j++) for (let i = i0; i < i1; i++) occ[(z * 4 + j) * 512 + x * 4 + i] = v;
  }
}
function aoUpload(c) {
  const m = 10, w = 64 + m * 2, X0 = c.x * 64 - m, Z0 = c.z * 64 - m, r = 4, k = 1 / (2 * r + 1);
  for (let z = 0; z < w; z++) for (let x = 0; x < w; x++) { const i = X0 + x, j = Z0 + z; t1[z * w + x] = i < 0 || j < 0 || i > 511 || j > 511 ? 0 : occ[j * 512 + i]; }
  for (let pass = 0; pass < 2; pass++) {
    for (let z = 0; z < w; z++) { let s = 0; for (let i = -r; i <= r; i++) s += t1[z * w + U.clamp(i, 0, w - 1)]; for (let x = 0; x < w; x++) { t2[z * w + x] = s * k; s += t1[z * w + Math.min(w - 1, x + r + 1)] - t1[z * w + Math.max(0, x - r)]; } }
    for (let x = 0; x < w; x++) { let s = 0; for (let i = -r; i <= r; i++) s += t2[U.clamp(i, 0, w - 1) * w + x]; for (let z = 0; z < w; z++) { t1[z * w + x] = s * k; s += t2[Math.min(w - 1, z + r + 1) * w + x] - t2[Math.max(0, z - r) * w + x]; } }
  }
  const o = new Uint8Array(4096); for (let z = 0; z < 64; z++) for (let x = 0; x < 64; x++) o[z * 64 + x] = 255 - Math.min(185, t1[(z + m) * w + x + m] * .86);
  gl.bindTexture(gl.TEXTURE_2D, tx.ao); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, c.x * 64, c.z * 64, 64, 64, gl.RED, gl.UNSIGNED_BYTE, o);
}

/* Per-plot facts for the shaders: power, zone, flood */
const maskD = new Uint8Array(T), mA = new Float32Array(T);
function maskTex() {                   // where town meets field, softened
  for (let t = 0; t < T; t++) mA[t] = W.road[t] || W.bid[t] || W.cov[t] || W.lev[t] === 1 || W.ramp[t] ? 1 : W.zone[t] ? .95 : W.rail[t] ? .8 : 0;
  for (let t = 0; t < T; t++) { const x = t % N, z = t / N | 0; let s = mA[t] * 2, k = 2; for (let d = 0; d < 4; d++) { const q = W.nbr(t, d); if (q >= 0) { s += mA[q]; k++; } } if (x && z) { s += mA[t - N - 1] * .6; k += .6; } if (x < N - 1 && z < N - 1) { s += mA[t + N + 1] * .6; k += .6; } maskD[t] = Math.min(255, s / k * 330); }
  gl.bindTexture(gl.TEXTURE_2D, tx.mask); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N, gl.RED, gl.UNSIGNED_BYTE, maskD);
}
const tileD = new Uint8Array(T * 4), ltA = new Float32Array(T * 3), ltB = new Float32Array(T * 3), ltD = new Uint8Array(T * 4), feed = new Uint8Array(256);
function tileTex() {
  for (let t = 0; t < T; t++) { const o = t * 4, b = W.bid[t] - 1; tileD[o] = b >= 0 ? (W.bon[b] && W.bs[b] < 2 ? 255 : 0) : 255; tileD[o + 1] = b < 0 ? W.zone[t] : 0; tileD[o + 2] = S.fl[t] ? 255 : 0; tileD[o + 3] = W.kind[t] ? 0 : 255; }
  gl.bindTexture(gl.TEXTURE_2D, tx.tile); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, tileD);
}
function lightTex() {
  feed.fill(1); for (let b = 0; b < W.nb; b++) if (W.bt[b] && W.bs[b] === 1 && !W.bon[b]) feed[(W.bx[b] >> 3) + (W.bz[b] >> 3) * 16] = 0;
  ltA.fill(0); const any = S.pw.sup > 0 || S.pop === 0;
  for (let t = 0; t < T; t++) {
    const x = t % N, z = t / N | 0, on = feed[(x >> 3) + (z >> 3) * 16] && any; let r = 0, g = 0, b = 0; const c = W.road[t], i = W.bid[t] - 1;
    if (c && on) { const k = c === 3 ? 1.5 : c === 2 ? .85 : .22; r += k; g += k * .66; b += k * .3; }
    if (i >= 0 && W.bon[i] && W.bs[i] === 1) { const ty = W.bt[i]; if (ty === 2) { r += .85; g += .74; b += .62; } else if (ty === 1) { r += .22; g += .17; b += .1; } else if (ty === 3) { r += .3; g += .3; b += .26; } else { r += .95; g += .74; b += .46; } }
    if (W.wall[t] === 2) { r += .9; g += .46; b += .12; } if (W.met[t] === 2) { r += .6; g += .75; b += .9; } if (W.bs[i] === 3) { r += 3; g += 1; }
    ltA[t * 3] = r; ltA[t * 3 + 1] = g; ltA[t * 3 + 2] = b;
  }
  for (let p = 0; p < 2; p++) { const a = p ? ltB : ltA, o = p ? ltA : ltB; for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const t = (z * N + x) * 3, l = x ? t - 3 : t, r = x < N - 1 ? t + 3 : t, u = z ? t - N * 3 : t, d = z < N - 1 ? t + N * 3 : t; for (let k = 0; k < 3; k++) o[t + k] = a[t + k] * .4 + (a[l + k] + a[r + k] + a[u + k] + a[d + k]) * .15; } }
  for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) ltD[t * 4 + k] = Math.min(255, Math.sqrt(ltA[t * 3 + k] * .55) * 255);
  gl.bindTexture(gl.TEXTURE_2D, tx.light); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, ltD);
}
R.setOverlay = data => { if (data) { gl.bindTexture(gl.TEXTURE_2D, tx.over); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N * 2, gl.RGBA, gl.UNSIGNED_BYTE, data); } R.over = !!data; };

/* ---------- Light through the day ---------- */
const lin = (...a) => a;
/* hour, sun colour, sky light, ground light, horizon, zenith */
const DAY = [
  [0, lin(.085, .12, .205), lin(.036, .05, .108), lin(.016, .02, .034), lin(.03, .045, .095), lin(.007, .012, .035)],
  [4.8, lin(.07, .09, .16), lin(.042, .056, .115), lin(.025, .028, .043), lin(.07, .065, .12), lin(.012, .02, .055)],
  [6.1, lin(.9, .42, .2), lin(.26, .27, .38), lin(.13, .11, .10), lin(.82, .42, .26), lin(.16, .24, .46)],
  [7.6, lin(2.2, 1.6, 1.0), lin(.40, .49, .64), lin(.26, .23, .18), lin(.72, .72, .70), lin(.16, .34, .66)],
  [11, lin(2.9, 2.55, 2.05), lin(.46, .58, .76), lin(.34, .30, .23), lin(.60, .73, .82), lin(.10, .28, .62)],
  [14.5, lin(2.95, 2.5, 1.9), lin(.46, .57, .74), lin(.34, .30, .23), lin(.62, .72, .78), lin(.10, .27, .60)],
  [16.6, lin(2.8, 1.95, 1.15), lin(.42, .46, .58), lin(.32, .25, .18), lin(.84, .62, .42), lin(.15, .28, .54)],
  [17.7, lin(2.2, 1.05, .42), lin(.34, .32, .43), lin(.24, .17, .13), lin(.95, .46, .22), lin(.15, .20, .42)],
  [18.5, lin(.5, .16, .09), lin(.17, .16, .28), lin(.09, .07, .09), lin(.44, .18, .17), lin(.055, .075, .22)],
  [19.4, lin(.05, .06, .11), lin(.052, .066, .145), lin(.024, .026, .046), lin(.07, .07, .16), lin(.016, .026, .085)],
  [24, lin(.085, .12, .205), lin(.036, .05, .108), lin(.016, .02, .034), lin(.03, .045, .095), lin(.007, .012, .035)]
];
/* Fields and leaves through the year (Jan to Dec) */
const CROP = [
  [[.13, .25, .05], [.14, .27, .05], [.42, .36, .10], [.46, .35, .17], [.40, .29, .15], [.36, .27, .14], [.13, .27, .07], [.09, .27, .05], [.13, .28, .05], [.33, .31, .09], [.26, .19, .10], [.15, .23, .06]],
  [[.60, .46, .04], [.64, .50, .04], [.30, .31, .09], [.44, .34, .18], [.42, .31, .17], [.34, .24, .12], [.10, .24, .06], [.08, .24, .05], [.12, .26, .06], [.21, .28, .07], [.30, .22, .12], [.24, .30, .07]],
  [[.17, .27, .07], [.18, .29, .07], [.34, .33, .10], [.40, .31, .16], [.37, .27, .15], [.30, .24, .12], [.15, .30, .08], [.13, .31, .07], [.17, .31, .07], [.24, .29, .09], [.22, .23, .09], [.17, .24, .07]],
  [[.22, .25, .09], [.24, .27, .09], [.31, .29, .11], [.36, .30, .13], [.38, .29, .14], [.32, .28, .12], [.16, .29, .07], [.12, .29, .05], [.13, .29, .05], [.20, .29, .08], [.23, .27, .09], [.22, .25, .09]]];
const LEAFT = [[.92, .95, .85], [1, 1, .9], [1.12, 1.08, .85], [1.1, 1.05, .82], [1.02, .98, .8], [.98, 1, .82], [.9, 1.12, .82], [.84, 1.12, .78], [.88, 1.12, .8], [.95, 1.05, .82], [.96, 1, .84], [.92, .95, .85]];
const seas3 = a => [0, 1, 2].map(i => S.seasonal(a.map(v => v[i])));
const env = R.env = {};
R.light = (h) => {
  let i = 0; while (i < DAY.length - 2 && DAY[i + 1][0] <= h) i++; const a = DAY[i], b = DAY[i + 1], f = U.sat((h - a[0]) / (b[0] - a[0])), mix = k => a[k].map((v, j) => U.lerp(v, b[k][j], f));
  const day = h > 5.4 && h < 18.75, rain = S.rain, haze = S.fog, E = env;
  E.sunC = mix(1); E.sky = mix(2); E.gnd = mix(3); E.fogC = mix(4); E.zen = mix(5); E.night = 1 - U.smooth(5.3, 6.7, h) + U.smooth(17.5, 19.0, h);
  let el, az; if (day) { const p = (h - 5.4) / 13.35; el = Math.sin(p * Math.PI) * 1.02; az = Math.PI * (1 - p); el = Math.max(el, .16); } else { el = .85; az = 2.2; }
  E.sun = [Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el) * .8 + .12]; const l = Math.hypot(...E.sun); E.sun = E.sun.map(v => v / l);
  const wt = U.sat(rain * 1.2), gl = (E.sky[0] + E.sky[1] + E.sky[2]) / 3; E.sunC = E.sunC.map(v => v * (1 - .78 * wt) * (1 - haze * .55)); E.sky = E.sky.map(v => U.lerp(v, gl * 1.02, wt * .7) * (1 + .12 * haze)); E.fogC = E.fogC.map((v, j) => U.lerp(v, [.42, .47, .52][j] * (1 - E.night * .9) + [.02, .03, .05][j], wt * .75)); E.zen = E.zen.map((v, j) => U.lerp(v, E.fogC[j] * .7, wt * .85));
  const hot = U.sat((S.temp - 36) / 8); E.fogC = E.fogC.map((v, j) => v * U.lerp(1, [1.12, 1.02, .86][j], hot * (1 - E.night)));
  E.exp = U.lerp(.66, 1.22, E.night) * (1 + wt * .28 * (1 - E.night)); E.crop = CROP.slice(0, 3).map(seas3); E.grass = seas3(CROP[3]); E.leaf = seas3(LEAFT);
  E.bloom = [S.seasonal([0, 0, .1, .75, 1, .8, .3, .1, 0, 0, 0, 0]), S.seasonal([0, 0, 0, .4, 1, .7, .1, 0, 0, 0, 0, 0])];
  E.lit = U.clamp(h > 17 ? U.smooth(17.3, 19.4, h) * .56 - U.smooth(21.5, 24, h) * .36 : h < 5 ? .2 - U.smooth(0, 1.6, h) * .13 : h < 7 ? .08 + .26 * U.smooth(4.6, 5.8, h) : .06, .04, .85); E.shops = h > 9 && h < 22.5 ? .94 : h > 7 && h <= 9 ? .3 + .3 * (h - 7) : h >= 22.5 ? .22 : .06;
  E.wet = U.sat(rain * 1.5 + (R.wetness || 0)); E.hour = h; return E;
};

/* ---------- Camera ---------- */
const cam = R.cam = { x: 82, z: 63, d: 34, yaw: .62, pitch: .86, fov: .56 };
R.view = (w, h) => {
  const c = cam, y = W.H(U.clamp(c.x, 0, N), U.clamp(c.z, 0, N)), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
  const e = [c.x + Math.sin(c.yaw) * cp * c.d, y + .1 + sp * c.d, c.z + Math.cos(c.yaw) * cp * c.d]; R.eye = e;
  const asp = w / h, fov = asp < 1 ? 2 * Math.atan(Math.tan(c.fov / 2) * Math.min(1.75, Math.pow(1 / asp, .62))) : c.fov; R.fovNow = fov;
  R.V = M.look(e, [c.x, y + .1, c.z], [0, 1, 0]); R.P = M.persp(fov, asp, Math.max(.12, c.d * .06), Math.max(420, c.d * 9)); R.VP = M.mul(R.P, R.V); R.IVP = M.inv(R.VP);
};
/* Where a screen point meets the ground */
R.ray0 = (px, py) => { const x = px / R.cw * 2 - 1, y = 1 - py / R.ch * 2, a = M.pt(R.IVP, x, y, -1), b = M.pt(R.IVP, x, y, 1); let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; const l = Math.hypot(dx, dy, dz); return [R.eye[0], R.eye[1], R.eye[2], dx / l, dy / l, dz / l]; };
R.ground = (px, py, h) => { const r = R.ray0(px, py), y = h === undefined ? .25 : h; if (r[4] > -.01) return null; let k = (y - r[1]) / r[4], x = r[0] + r[3] * k, z = r[2] + r[5] * k; if (h === undefined && x > 0 && z > 0 && x < N && z < N) { k = (Math.max(-.2, W.H(x, z)) - r[1]) / r[4]; x = r[0] + r[3] * k; z = r[2] + r[5] * k; } return [x, z]; };
const HB = [0, .5, .95, 1.9, 3.4];
R.heightB = b => { const ty = W.bt[b]; return W.bs[b] === 0 ? .4 : ty < 4 ? (ty === 3 ? [0, .45, .6, .8, .8] : HB)[W.bl[b]] : ({ tanki: 1.8, ghanta: 2.2, thermal: 1.6, gol: 1.5, station: 1.0, mill: 1.1, hosp: 1.3, inst: 1.1, church: .9, mandir: 1, stadium: .55 })[D.B[ty].k] || .4; };
R.pick = (px, py) => {           // building or plot under the finger, tall ones first
  const r = R.ray0(px, py); if (r[4] > -.005) return null; let k = Math.max(0, (4.4 - r[1]) / r[4]); const st = .07, end = (-.1 - r[1]) / r[4];
  for (; k < end; k += st) { const x = r[0] + r[3] * k, y = r[1] + r[4] * k, z = r[2] + r[5] * k; if (x < 0 || z < 0 || x >= N || z >= N) continue; const t = (z | 0) * N + (x | 0), b = W.bid[t] - 1; if (b >= 0 && y - W.H(x, z) < R.heightB(b)) { const mx = W.bx[b] + W.bw[b] / 2, mz = W.bz[b] + W.bh[b] / 2, hw = W.bw[b] / 2 - .06, hh = W.bh[b] / 2 - .06; if (Math.abs(x - mx) < hw && Math.abs(z - mz) < hh) return { b, t, x, z }; } if (W.lev[t] === 1 && !W.ramp[t]) { const m = W.mid(t + T), h = W.baseY(x, z) + W.FLY; if (y < h + .05 && y > h - .12 && Math.hypot(x - m.x, z - m.z) < .5) return { b: -1, t, n: t + T, x, z }; } if (y < W.H(x, z)) return { b, t, x, z }; }
  return null;
};
R.project = (x, y, z) => { if (!R.VP) return null; const p = M.pt(R.VP, x, y, z); return p[3] <= 0 ? null : [(p[0] * .5 + .5) * R.cw, (.5 - p[1] * .5) * R.ch, p[2]]; };

/* ---------- Drawing ---------- */
const U3 = (l, v) => l && gl.uniform3fv(l, v);
function common(p, t) {
  const u = p.u, E = env; gl.useProgram(p.p); gl.uniformMatrix4fv(u.uVP, false, R.VP); if (u.uSVP) gl.uniformMatrix4fv(u.uSVP, false, R.SVP);
  U3(u.uEye, R.eye); U3(u.uSun, E.sun); U3(u.uSunC, E.sunC); U3(u.uSkyC, E.sky); U3(u.uGndC, E.gnd); U3(u.uFogC, E.fogC); U3(u.uZen, E.zen);
  if (u.uFog) gl.uniform4f(u.uFog, R.fogD, S.fog * 1.5 + (E.hour > 5 && E.hour < 8 ? .08 : 0), 2.2, 0); gl.uniform1f(u.uTime, t); gl.uniform1f(u.uNight, E.night); gl.uniform1f(u.uExp, E.exp); gl.uniform1f(u.uWet, E.wet);
  if (u.uCrop) gl.uniform3fv(u.uCrop, [].concat(...E.crop)); U3(u.uGrass, E.grass); gl.uniform1f(u.uHealth, S.river / 100); if (u.uFlow) gl.uniform2fv(u.uFlow, R.flow || [1, 0]); gl.uniform1f(u.uOver, R.overK || 0);
  const bind = (n, l, x) => { if (!l) return; gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(l, n); };
  bind(0, u.uShadow, sh ? sh.t : tx.noSh || (tx.noSh = noShadow())); bind(1, u.uLight, tx.light); bind(2, u.uAO, tx.ao); bind(3, u.uTile, tx.tile); bind(4, u.uOverT, tx.over); bind(5, u.uRiv, tx.riv); bind(6, u.uMask, tx.mask); gl.uniform1f(u.uShOn, R.shOn);
}
const noShadow = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 1, 1, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return t; };
function shadowTarget(n) {
  if (sh && sh.n === n) return; if (sh) { gl.deleteTexture(sh.t); gl.deleteFramebuffer(sh.f); sh = null; } if (!n) return;
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, n, n, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); sh = { t, f, n };
}
const planes = m => { const p = []; for (const [i, s] of [[0, 1], [0, -1], [1, 1], [1, -1]]) p.push([m[3] + s * m[i], m[7] + s * m[4 + i], m[11] + s * m[8 + i], m[15] + s * m[12 + i]]); return p; };
const seen = (P, x0, y0, z0, x1, y1, z1) => { for (const p of P) if (p[0] * (p[0] > 0 ? x1 : x0) + p[1] * (p[1] > 0 ? y1 : y0) + p[2] * (p[2] > 0 ? z1 : z0) + p[3] < 0) return false; return true; };
const G1 = new X.Geo(60000);
R.budget = 6;
function rebuild(vis) {
  const t0 = performance.now(); for (let i = 0; i < 64; i++) if (W.dirty[i]) { W.dirty[i] = 0; const c = chunks[i]; c.dn = c.df = c.da = 1; }
  if (aoAll) { aoAll = false; for (const c of chunks) aoChunk(c); for (const c of chunks) aoUpload(c); for (const c of chunks) c.da = 0; }
  for (const c of vis) if (c.da) { c.da = 0; aoChunk(c); for (const n of chunks) if (Math.abs(n.x - c.x) < 2 && Math.abs(n.z - c.z) < 2) aoUpload(n); }
  let first = 1; for (const c of vis) {
    const nr = c.lod; if (nr ? !c.dn : !c.df) continue; if (!first && performance.now() - t0 > R.budget) { R.pending = true; break; } first = 0;
    X.chunk(c.x, c.z, nr, G1); fill(nr ? c.near : c.far, G1); if (nr) { c.dn = 0; c.smoke = G1.smoke; c.lamps = G1.lamps; } else { c.df = 0; if (!c.smoke.length) c.smoke = G1.smoke; } c.has = 1;
  }
}
function city(u, vis, own) { for (const c of vis) { const m = c.lod && (!c.dn || c.near.n) && c.near.n ? c.near : c.far.n ? c.far : c.near; if (!m.n) continue; gl.uniform3f(u.uOrg, c.x * 16, 0, c.z * 16); gl.bindVertexArray(m.v); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); R.stats.tri += m.n / 3; R.stats.draw++; } }
R.visChunks = [];
R.frame = (t, hour) => {
  if (R.lost) return; const Q = QS[R.q]; R.cw = cv.clientWidth || 1; R.ch = cv.clientHeight || 1; const dp = Math.min(globalThis.devicePixelRatio || 1, Q.dpr) * R.dpr, w = Math.max(1, Math.round(R.cw * dp)), h = Math.max(1, Math.round(R.ch * dp));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  R.view(w, h); R.light(hour); R.stats.tri = R.stats.draw = 0; R.pending = false; R.fogD = (1 + S.rain * .9 + S.fog * .7) / Math.max(210, cam.d * 7.5);
  const sig = S.viewRev + '|' + W.rev.b + '|' + W.rev.zone + '|' + S.floodRev + '|' + W.rev.road; if (sig !== R.sig) { R.sig = sig; tileTex(); R.lt = 0; } const ms = W.rev.b + '|' + W.rev.zone + '|' + W.rev.road; if (ms !== R.msig) { R.msig = ms; maskTex(); } if (env.night > .02 && (!R.lt || t - R.lt > 1.5)) { R.lt = t || .01; lightTex(); }
  const P = planes(R.VP), vis = [], near = Q.near * (R.nearK || 1);
  for (const c of chunks) { const x = c.x * 16, z = c.z * 16; if (!seen(P, x - 2, -1, z - 2, x + 20, 5, z + 20)) continue; const dx = Math.max(x - R.eye[0], 0, R.eye[0] - x - 16), dz = Math.max(z - R.eye[2], 0, R.eye[2] - z - 16); c.dist = Math.hypot(dx, dz, R.eye[1] * .8); c.lod = c.dist < near ? 1 : 0; vis.push(c); } vis.sort((a, b) => a.dist - b.dist); R.visChunks = vis;
  rebuild(vis);
  /* shadow map around what the camera sees */
  shadowTarget(Q.sh); R.shOn = 0;
  if (sh && env.sunC[0] > .04) {
    R.shOn = Q.tap; const r = U.clamp(cam.d * (.62 + (1 - Math.sin(cam.pitch)) * .5), 6, 92), f = cam.d * Math.cos(cam.pitch) * .22, cx = cam.x - Math.sin(cam.yaw) * f, cz = cam.z - Math.cos(cam.yaw) * f, s = env.sun, V = M.look([cx + s[0] * 60, s[1] * 60, cz + s[2] * 60], [cx, 0, cz], [0, 1, .001]), px = 2 * r / sh.n, o = M.pt(V, 0, 0, 0), ox = o[0] % px, oy = o[1] % px;
    const LP = M.ortho(-r + ox, r + ox, -r + oy, r + oy, 1, 130); R.SVP = M.mul(LP, V); const lp = planes(R.SVP), sv = [];
    for (const c of chunks) { const x = c.x * 16, z = c.z * 16; if (seen(lp, x - 2, -1, z - 2, x + 20, 5, z + 20) && c.has) sv.push(c); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, sh.f); gl.viewport(0, 0, sh.n, sh.n); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.depthMask(true); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3);
    const p = prog.depth; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uVP, false, R.SVP); gl.uniform1f(p.u.uTime, t); gl.uniform1f(p.u.uWind, R.wind || 1); const keep = R.stats.tri; city(p.u, sv); R.stats.shTri = R.stats.tri - keep; R.stats.tri = keep;
    const q = prog.instD; gl.useProgram(q.p); gl.uniformMatrix4fv(q.u.uVP, false, R.SVP); for (const k in INST) { const i = INST[k]; if (!i.n || i.noSh) continue; upInst(i); gl.bindVertexArray(i.m.v); gl.drawElementsInstanced(gl.TRIANGLES, i.m.n, gl.UNSIGNED_INT, 0, i.n); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  } else { R.SVP = R.SVP || new Float32Array(16); for (const k in INST) if (INST[k].n) upInst(INST[k]); }
  draw(t, w, h, vis);
};
function upInst(i) { gl.bindBuffer(gl.ARRAY_BUFFER, i.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, i.d.subarray(0, i.n * 8)); }
function cityUniforms(p, t) {
  const u = p.u, E = env; common(p, t); gl.uniform1f(u.uWind, R.wind || 1); gl.uniform1f(u.uLit, E.lit); gl.uniform1f(u.uShops, E.shops); gl.uniform1f(u.uZoneV, R.zoneK || 0); gl.uniform1f(u.uHour, E.hour); gl.uniform1f(u.uLevel, S.level); gl.uniform1f(u.uShPx, sh ? 1.1 / sh.n : .001);
  gl.uniform1i(u.uFest, S.fest ? ({ diwali: 1, kites: 0, holi: 0, eid: 5, azadi: 4, xmas: 3 })[S.fest.k] || 0 : 0); const s = R.sel; gl.uniform4f(u.uSel, s ? s[0] : 0, s ? s[1] : 0, s ? s[2] : 0, s ? s[3] : 0); gl.uniform4f(u.uGhost, 0, 0, 0, 0); gl.uniform2fv(u.uBloom, E.bloom); U3(u.uLeafT, E.leaf);
}
function draw(t, w, h, vis) {
  gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE);
  let p = prog.city; cityUniforms(p, t); city(p.u, vis);
  p = prog.inst; common(p, t); for (const k in INST) { const i = INST[k]; if (!i.n) continue; gl.bindVertexArray(i.m.v); gl.drawElementsInstanced(gl.TRIANGLES, i.m.n, gl.UNSIGNED_INT, 0, i.n); R.stats.tri += i.m.n / 3 * i.n; R.stats.draw++; }
  gl.disable(gl.CULL_FACE); p = prog.far; common(p, t); if (R.ray) gl.uniform4fv(p.u.uRay, R.ray); gl.bindVertexArray(farV); gl.drawArrays(gl.TRIANGLES, 0, 6);
  p = prog.sky; common(p, t); gl.uniformMatrix4fv(p.u.uIVP, false, R.IVP); gl.uniform1f(p.u.uCloud, U.sat(S.rain * 1.3 + (S.mon() >= 5 && S.mon() <= 8 ? .35 : .06))); gl.bindVertexArray(emptyV); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); p = prog.water; common(p, t); gl.uniform1f(p.u.uLevel, S.level); gl.uniform1f(p.u.uLake, W.LAKE - .06); gl.uniform1f(p.u.uRain, S.rain); gl.bindVertexArray(waterV.v); gl.drawArrays(gl.TRIANGLES, 0, waterV.n);
  if (R.tiles && R.tiles.length) { gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); p = prog.tile; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uVP, false, R.VP); gl.bindVertexArray(tileV.v); gl.bindBuffer(gl.ARRAY_BUFFER, tileV.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(R.tiles), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, R.tiles.length / 7); gl.depthMask(true); }
  if (R.ribs) { gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); p = prog.tile; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uVP, false, R.VP); gl.bindVertexArray(tileV.v); gl.bindBuffer(gl.ARRAY_BUFFER, tileV.b); R.ribs.forEach((a, i) => { if (!a.length) return; if (!i) gl.disable(gl.DEPTH_TEST); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, a.length / 7); if (!i) gl.enable(gl.DEPTH_TEST); }); gl.depthMask(true); }
  if (R.ghostOn) { gl.enable(gl.CULL_FACE); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); p = prog.city; cityUniforms(p, t); gl.uniform4f(p.u.uSel, 0, 0, 0, 0); const g = R.ghostOn; gl.uniform4f(p.u.uGhost, ...(g.ok ? [.55, .95, .6] : [1, .3, .22]), .8 + .1 * Math.sin(t * 5)); gl.uniform3f(p.u.uOrg, g.x, 0, g.z); gl.bindVertexArray(ghost.v); gl.drawElements(gl.TRIANGLES, ghost.n, gl.UNSIGNED_INT, 0); gl.disable(gl.CULL_FACE); }
  /* smoke, then glows */
  if (nA + nB) {
    p = prog.puff; common(p, t); const v = R.V; gl.uniform3f(p.u.uR, v[0], v[4], v[8]); gl.uniform3f(p.u.uU, v[1], v[5], v[9]); gl.depthMask(false); PF.set(PB.subarray(0, nB * 12), 0); PF.set(PA.subarray(0, nA * 12), nB * 12); gl.bindVertexArray(quadV); gl.bindBuffer(gl.ARRAY_BUFFER, puffBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, PF.subarray(0, (nA + nB) * 12));
    const go = (a, n, off) => { if (!n) return; gl.uniform1f(p.u.uAdd, a); for (let i = 0; i < 3; i++) gl.vertexAttribPointer(5 + i, 4, gl.FLOAT, false, 48, off * 48 + i * 16); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n); };
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); go(0, nB, 0); gl.blendFunc(gl.ONE, gl.ONE); go(1, nA, nB); gl.depthMask(true);
  }
  if (S.rain > .04) { gl.depthMask(false); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); p = prog.rain; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uVP, false, R.VP); const s = U.clamp(cam.d * .9, 5, 60), v = R.V; gl.uniform3f(p.u.uC, cam.x, 0, cam.z); gl.uniform3f(p.u.uR, v[0], v[4], v[8]); gl.uniform1f(p.u.uTime, t); gl.uniform1f(p.u.uS, s); const k = env.night > .5 ? .35 : .82; gl.uniform3f(p.u.uCol, k * .85, k * .92, k); gl.bindVertexArray(emptyV); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(1100 * S.rain * (R.q ? 1 : .5))); gl.depthMask(true); }
  gl.disable(gl.BLEND); gl.bindVertexArray(null);
}
R.setGhost = o => { if (!o) { R.ghostOn = null; R.gKey = ''; return; } const k = o.k + o.f.w + o.f.r; if (k !== R.gKey) { R.gKey = k; const g = new X.Geo(4096); g.at(o.f.w / 2, 0, o.f.h / 2, 0); face(g, o.f.r); X.building(g, D.T[o.k], 1, 77, 1, 1, 1, D.B[D.T[o.k]].w, D.B[D.T[o.k]].h); fill(ghost, g); } R.ghostOn = { x: o.f.x, z: o.f.z, ok: o.f.ok }; };
const face = (g, r) => { if (r & 1) { g.c = 0; g.s = r === 1 ? 1 : -1; } else { g.s = 0; g.c = r === 2 ? 1 : -1; } };
/* Flat coloured plots for previews: [t, r,g,b,a] list */
/* Ribbons show a road before it is built. L: points, hw: half width, c: colour, up: how high it flies along its length (0 to 1), dir: arrows */
const ribbon = (a, x, r) => {
  const L = W.resample(r.L, .28), n = L.length - 1, tot = Math.max(1, n) * .28, [cr, cg, cb] = r.c, al = r.a || .7; let p = null;
  const y = (px, pz) => { const t = U.clamp(Math.floor(pz), 0, N - 1) * N + U.clamp(Math.floor(px), 0, N - 1); return W.wet(t) ? W.DECK + .06 : Math.max(W.H(px, pz), 0) + .045; };
  for (let i = 0; i <= n; i++) {
    const c = L[i], u = L[Math.max(0, i - 1)], v = L[Math.min(n, i + 1)], l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1, nx = -(v[1] - u[1]) / l * r.hw, nz = (v[0] - u[0]) / l * r.hw, g0 = y(c[0], c[1]), lift = r.up ? r.up(i / Math.max(1, n)) * W.FLY : 0, h = g0 + lift, q = [c[0] + nx, h, c[1] + nz, c[0] - nx, h, c[1] - nz, g0];
    if (p && !(r.dash && i % 5 > 2)) { for (const [A, f] of [[a, al], [x, al * .38]]) for (const k of [[p, 0], [q, 0], [q, 3], [p, 0], [q, 3], [p, 3]]) A.push(k[0][k[1]], k[0][k[1] + 1], k[0][k[1] + 2], cr, cg, cb, f); if (lift > .05) for (const e of [0, 3]) for (const k of [[p, 1], [q, 1], [q, 0], [p, 1], [q, 0], [p, 0]]) a.push(k[0][e], k[1] ? k[0][1] : k[0][6], k[0][e + 2], cr, cg, cb, al * .32); }
    if (r.dir && i % 6 === 3 && i < n) { const tx = (v[0] - u[0]) / l, tz = (v[1] - u[1]) / l; for (const k of [[-.1, 1], [.17, 0], [-.1, -1]]) a.push(c[0] + tx * k[0] + nx * .55 * k[1], h + .02, c[1] + tz * k[0] + nz * .55 * k[1], 1, 1, 1, .95); }
    p = q;
  }
  return tot;
};
R.setTiles = (list, ribs) => {
  R.ribs = null; if (ribs && ribs.length) { const a = [], x = []; for (const r of ribs) if (r.L.length > 1) ribbon(a, x, r); R.ribs = [x, a]; }
  if (!list) { R.tiles = null; return; } const a = []; for (const [t, r, g, b, al, k] of list) { const x = t % N, z = t / N | 0, e = k ? .02 : .05, w = W.wet(t) ? W.DECK + .06 : 0, y = (i, j) => Math.max(w, W.H(i, j) + .035); const p = [[x + e, z + 1 - e], [x + 1 - e, z + 1 - e], [x + 1 - e, z + e], [x + e, z + 1 - e], [x + 1 - e, z + e], [x + e, z + e]]; for (const q of p) a.push(q[0], y(q[0], q[1]), q[1], r, g, b, al); } R.tiles = a;
};

/* ---------- Pictures of buildings for the menus ---------- */
R.thumb = (draw, size = 144, span = 1, up = 0) => {
  const keep = [R.VP, R.eye, R.SVP, R.shOn, R.overK, R.sel, S.fest, S.river], E0 = Object.assign({}, env), rain = S.rain, fog = S.fog; S.rain = 0; S.fog = 0; S.fest = null; R.light(9.4); env.night = 0; env.wet = 0; R.overK = 0; R.sel = null; R.shOn = 0;
  const f = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer(), sp = 4;
  gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, sp, gl.RGBA8, size, size); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, sp, gl.DEPTH_COMPONENT24, size, size);
  gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
  const g = new X.Geo(4096), m = mesh(); g.at(8, 0, 8, 0); draw(g); fill(m, g); const r = 60, e = [8 + r * .52, r * .62, 8 + r * .72], k = span * .74; R.eye = e; R.VP = M.mul(M.ortho(-k, k, -k * .82 + up, k * 1.18 + up, 1, 160), M.look(e, [8, 0, 8], [0, 1, 0])); R.fogD = 0;
  gl.viewport(0, 0, size, size); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true); cityUniforms(prog.city, 1); gl.uniform1f(prog.city.u.uZoneV, 0); gl.uniform3f(prog.city.u.uOrg, 200, 0, 200); gl.uniformMatrix4fv(prog.city.u.uVP, false, M.mul(R.VP, (() => { const q = new Float32Array(16); q[0] = q[5] = q[10] = q[15] = 1; q[12] = q[14] = -200; return q; })())); gl.uniform3f(prog.city.u.uEye, e[0] + 200, e[1], e[2] + 200);
  gl.bindVertexArray(m.v); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0);
  const f2 = gl.createFramebuffer(), c2 = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, c2); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, size, size); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f2); gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c2); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); gl.blitFramebuffer(0, 0, size, size, 0, 0, size, size, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, f2); const px = new Uint8Array(size * size * 4); gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  for (const b of [c, d, c2]) gl.deleteRenderbuffer(b); gl.deleteFramebuffer(f); gl.deleteFramebuffer(f2); gl.deleteVertexArray(m.v); gl.deleteBuffer(m.b); gl.deleteBuffer(m.i); gl.bindVertexArray(null);
  const o = document.createElement('canvas'); o.width = o.height = size; const x2 = o.getContext('2d'), im = x2.createImageData(size, size); for (let y = 0; y < size; y++) im.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4); x2.putImageData(im, 0, 0);
  [R.VP, R.eye, R.SVP, R.shOn, R.overK, R.sel, S.fest, S.river] = keep; Object.assign(env, E0); S.rain = rain; S.fog = fog; return o;
};
})();
