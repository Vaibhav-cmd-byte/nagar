'use strict';
/* Nagar: everything that moves. Vehicles carry real residents between their real homes and jobs. */
(function () {
const G = globalThis.G, { U, D, W, S, X, R } = G, N = D.N, T = N * N, TM = T - 1, T2 = T * 2, DX = D.DX, DZ = D.DZ, ID = D.T;
const A = G.A = { list: [], trains: [], metros: [], boats: [], cows: [], follow: null, max: 220, time: 0 };
const rnd = Math.random, cam = R.cam, hue = c => [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255];
const CAR = [0xF2EFE8, 0xF2EFE8, 0xC9CCCE, 0x8C949A, 0x9C2F2A, 0x2F4A6E, 0x3E4448, 0x7A5A3C, 0xD9D2BE].map(hue), SHIRT = [0xEDE6D6, 0x5B84B8, 0xB4432F, 0xE2A02B, 0x3E8E54, 0x8A5FA0, 0xD8708C, 0x3F7F86, 0x5A4A42, 0xF0D9A8].map(hue), SAREE = [0xC2336B, 0xE2842B, 0x2F8F7A, 0x9C3FA0, 0xD9342F, 0x3F5FB0, 0xE8B92E].map(hue), BUS = [0x2F7F86, 0xD9682B, 0x3E8E54].map(hue), TRUCK = [0xD9682B, 0x2F62A0, 0xE2A02B, 0x9C2F2A].map(hue);

/* ---------- Models. Front is +z. Material: 1 takes the instance colour, 2 lamps, 3 tail lights, 4 legs, 5 wings, 6 lit windows ---------- */
A.models = () => {
  const m = (k, f) => R.model(k, g => { g.at(0, 0, 0, 0); f(g); });
  const lights = (g, w, y, z, b) => { for (const q of [-1, 1]) { g.box(q * w, y, z, .02, .014, .006, 0xFFF1C8, 2); g.box(q * w, y, -b, .02, .012, .006, 0xD9201A, 3); } };
  m('car', g => { g.box(0, .018, 0, .115, .042, .26, 0xFFFFFF, 1, .8); g.box(0, .06, -.012, .1, .042, .15, 0x26323A, 0, .9, -1); g.flat(-.05, -.087, .05, .063, .102, 0xFFFFFF, 1); for (const x of [-.055, .055]) for (const z of [-.08, .08]) g.box(x, 0, z, .014, .036, .044, 0x1E1F21); lights(g, .04, .035, .131, .131); });
  m('erick', g => { g.box(0, .024, -.01, .095, .03, .17, 0xFFFFFF, 1, .8); g.box(0, .054, -.062, .09, .05, .05, 0x3A3F44); g.box(0, .148, -.012, .104, .01, .17, 0xFFFFFF, 1); for (const x of [-.046, .046]) { g.box(x, .054, .062, .006, .095, .006, 0x4A5055); g.box(x, .054, -.088, .006, .095, .006, 0x4A5055); g.box(x, 0, -.06, .012, .034, .036, 0x1E1F21); } g.box(0, 0, .082, .012, .036, .036, 0x1E1F21); g.box(0, .054, .03, .03, .055, .022, 0x6A7A88); g.box(0, .11, .03, .02, .024, .02, 0x8A5A3C); g.box(-.022, .06, -.045, .028, .05, .022, 0xC2336B); g.box(-.022, .112, -.045, .02, .022, .02, 0x8A5A3C); g.box(.022, .06, -.045, .028, .05, .022, 0xE8E0CC); g.box(.022, .112, -.045, .02, .022, .02, 0x9C6B45); lights(g, .03, .05, .088, .096); });
  m('auto', g => { g.box(0, .022, 0, .1, .05, .19, 0x3E8E54, 0, .8); g.box(0, .072, -.02, .1, .07, .14, 0xE8B92E, 0, .9); g.box(0, .08, .052, .09, .05, .006, 0x26323A); for (const q of [-1, 1]) { g.side(q > 0 ? .051 : -.051, q > 0 ? .02 : -.04, q > 0 ? .051 : -.051, q > 0 ? -.04 : .02, .07, .13, q, 0, 0x23282B, 0, 1, 1, 0, 1, 0, 1); g.box(q * .046, 0, -.06, .012, .034, .036, 0x1E1F21); } g.box(0, 0, .085, .012, .036, .036, 0x1E1F21); lights(g, .03, .045, .097, .097); });
  m('bike', g => { g.box(0, .03, 0, .022, .034, .1, 0x33383C); g.box(0, .055, .02, .024, .018, .04, 0xFFFFFF, 1); for (const z of [-.05, .055]) g.box(0, 0, z, .01, .042, .042, 0x1E1F21); g.box(0, .068, -.012, .036, .052, .024, 0xFFFFFF, 1); g.box(0, .12, -.008, .026, .028, .03, 0x33383C); g.box(0, .035, .01, .046, .034, .02, 0x3E4654); g.box(0, .07, .04, .056, .006, .008, 0x33383C); g.box(0, .06, .066, .016, .014, .006, 0xFFF1C8, 2); g.box(0, .055, -.066, .016, .01, .006, 0xD9201A, 3); });
  m('cycle', g => { for (const z of [-.045, .045]) g.box(0, 0, z, .006, .044, .044, 0x2A2D30); g.box(0, .04, 0, .008, .012, .07, 0x9C2F2A); g.box(0, .062, -.012, .034, .05, .022, 0xFFFFFF, 1); g.box(0, .112, -.008, .022, .026, .024, 0x7A4B36); g.box(0, .03, .004, .036, .034, .016, 0x4A4F58); });
  m('bus', g => { g.box(0, .035, 0, .165, .1, .6, 0xFFFFFF, 1, .85); g.box(0, .135, 0, .16, .07, .58, 0x26343C, 6, 1, -1); g.box(0, .2, 0, .165, .03, .6, 0xF2EFE6); for (const x of [-.075, .075]) for (const z of [-.19, .19]) g.box(x, 0, z, .02, .06, .07, 0x1E1F21); g.box(0, .185, .302, .1, .024, .004, 0xF0B428, 2); lights(g, .06, .06, .302, .302); });
  m('truck', g => { g.box(0, .04, -.06, .15, .13, .34, 0xFFFFFF, 1, .8); g.box(0, .17, -.06, .14, .03, .32, 0xC2A468); g.box(0, .035, .17, .145, .14, .11, 0xE8B92E, 0, .85); g.box(0, .1, .226, .12, .05, .004, 0x26323A); g.box(0, .18, .19, .15, .03, .07, 0xC2322C); for (const x of [-.068, .068]) for (const z of [-.16, -.09, .16]) g.box(x, 0, z, .02, .05, .056, 0x1E1F21); lights(g, .052, .055, .228, .232); });
  m('amb', g => { g.box(0, .024, 0, .13, .1, .29, 0xF6F4EE, 0, .85); g.box(0, .07, .0, .132, .016, .292, 0x2B78B8); g.box(0, .078, .13, .11, .036, .034, 0x26323A); g.box(0, .124, .03, .08, .018, .022, 0x3C8CFF, 2); for (const x of [-.06, .06]) for (const z of [-.09, .09]) g.box(x, 0, z, .014, .04, .046, 0x1E1F21); lights(g, .045, .04, .146, .146); });
  m('engine', g => { g.box(0, .034, 0, .15, .12, .4, 0xC2322C, 0, .85); g.box(0, .154, -.04, .06, .022, .32, 0xD5D2C8); g.box(0, .1, .18, .13, .044, .045, 0x26323A); g.box(0, .156, .14, .1, .018, .024, 0xFF5A3C, 2); for (const x of [-.07, .07]) for (const z of [-.13, .13]) g.box(x, 0, z, .018, .05, .056, 0x1E1F21); lights(g, .052, .05, .202, .202); });
  const legs = (g, c) => { for (const q of [-1, 1]) g.box(q * .009, 0, 0, .013, .052, .016, c, 4, 1); };
  m('man', g => { const n = g.nv; legs(g, 0x4A4F58); for (let i = n; i < g.nv; i++) g.i8[i * 24 + 11] = g.i16[i * 12 + 1] > 20 ? 0 : 127; g.box(0, .05, 0, .036, .054, .024, 0xFFFFFF, 1); g.box(0, .104, 0, .021, .026, .022, 0x8A5A3C); g.box(0, .124, -.002, .024, .01, .025, 0x221C1A); });
  m('woman', g => { g.box(0, 0, 0, .034, .056, .028, 0xFFFFFF, 1, .85); g.box(0, .054, 0, .032, .046, .024, 0xFFFFFF, 1); g.box(0, .1, 0, .02, .025, .021, 0x9C6B45); g.box(0, .1, -.008, .025, .034, .014, 0x221C1A); });
  m('kid', g => { const n = g.nv; for (const q of [-1, 1]) g.box(q * .007, 0, 0, .01, .036, .012, 0x3A5A9C, 4, 1); for (let i = n; i < g.nv; i++) g.i8[i * 24 + 11] = g.i16[i * 12 + 1] > 14 ? 0 : 127; g.box(0, .035, 0, .028, .036, .02, 0xFFFFFF, 1); g.box(0, .071, 0, .02, .024, .02, 0x9C6B45); g.box(0, .09, 0, .022, .009, .022, 0x221C1A); });
  m('cow', g => X.cowM(g, 0, 0, 0, 0)); m('cow2', g => X.cowM(g, 0, 0, 0, 2)); m('dog', g => { g.box(0, .028, 0, .026, .024, .07, 0xB98A55); g.box(0, .044, .038, .02, .022, .026, 0xA87A48); for (const x of [-.008, .008]) for (const z of [-.024, .024]) g.box(x, 0, z, .007, .03, .007, 0xA87A48); g.box(0, .048, -.044, .006, .026, .006, 0xB98A55); });
  m('loco', g => { g.box(0, .05, 0, .16, .15, .74, 0xB4432F, 0, .8); g.box(0, .2, 0, .15, .03, .7, 0x8A8F92); g.box(0, .12, 0, .163, .03, .742, 0xF2DE9E); g.box(0, .14, .355, .13, .05, .034, 0x26323A); g.box(0, .23, -.1, .1, .05, .012, 0x4A5055); for (const z of [-.24, .24]) g.box(0, .01, z, .13, .045, .18, 0x26282B); g.box(0, .195, .372, .04, .026, .006, 0xFFF1C8, 2); });
  m('coach', g => { g.box(0, .05, 0, .16, .06, .76, 0xFFFFFF, 1, .8); g.box(0, .11, 0, .158, .06, .755, 0x2A3A48, 6, 1, -1); g.box(0, .165, 0, .16, .025, .76, 0xFFFFFF, 1); g.box(0, .19, 0, .13, .02, .72, 0x9AA0A2); for (const z of [-.26, .26]) g.box(0, .01, z, .12, .045, .16, 0x26282B); });
  m('goods', g => { g.box(0, .055, 0, .15, .13, .56, 0xFFFFFF, 1, .75); for (let i = 0; i < 4; i++) g.box(0, .055, -.21 + i * .14, .156, .13, .012, 0x5A4238); for (const z of [-.18, .18]) g.box(0, .01, z, .12, .045, .14, 0x26282B); });
  m('mcar', g => { g.box(0, .03, 0, .19, .07, .72, 0xE6E9EA, 0, .85); g.box(0, .1, 0, .186, .062, .716, 0x25404E, 6, 1, -1); g.box(0, .16, 0, .19, .034, .72, 0xE6E9EA); g.box(0, .084, 0, .193, .014, .722, 0xE2682B); g.box(0, .15, .361, .1, .02, .004, 0xFFE9B0, 2); });
  m('boat', g => { g.lathe(0, .0, 0, [[.02, -.03], [.07, 0], [.085, .035]], 8, 0x7A4E30, 0, .7, .75, 2.3); g.flat(-.045, -.15, .045, .15, .012, 0x9C6B45); g.box(0, .012, -.06, .034, .07, .024, 0xFFFFFF, 1); g.box(0, .082, -.06, .021, .026, .022, 0x8A5A3C); g.box(.11, .03, -.02, .2, .006, .008, 0xC2A468); g.box(-.11, .03, -.02, .2, .006, .008, 0xC2A468); });
  const dol = (g, tilt) => {                       // a smooth body, bent along its length
    const n = 9, seg = 11, R0 = [.004, .017, .03, .037, .038, .034, .027, .019, .012, .008, .004], c = 0x8299A8, belly = 0xC9D3D6, s0 = g.nv;
    for (let j = 0; j < seg; j++) { const f = j / (seg - 1), z = .15 - f * .33, y = Math.sin(f * 3.1) * .022 + (.5 - f) * tilt, r = R0[j]; for (let i = 0; i <= n; i++) { const a = i / n * 6.28319, x = Math.cos(a), w = Math.sin(a); g.v(x * r, y + w * r, z, x, w, j < 3 ? .5 : -.12, w < -.35 ? belly : c, 1, 0, 0, 0); } }
    for (let j = 0; j < seg - 1; j++) for (let i = 0; i < n; i++) { const p = s0 + j * (n + 1) + i, q = p + n + 1; g.q(p, p + 1, q + 1, q); }
    const at = f => [.15 - f * .33, Math.sin(f * 3.1) * .022 + (.5 - f) * tilt], fin = (a, b2, d, k) => { const N1 = g.v(...a, 0, .8, .4, k, 1, 0, 0, 0), N2 = g.v(...b2, 0, .8, .4, k, 1, 0, 0, 0), N3 = g.v(...d, 0, .8, .4, k, 1, 0, 0, 0); g.tri(N1, N2, N3); g.tri(N1, N3, N2); };
    const [zb, yb] = at(.02), [zf, yf] = at(.46), [zt, yt] = at(1), [zp, yp] = at(.3); g.box(0, yb - .008, zb + .03, .011, .011, .07, belly); fin([0, yf + .034, zf + .02], [0, yf + .06, zf - .03], [0, yf + .03, zf - .035], 0x6F8696); for (const q of [-1, 1]) { fin([0, yt, zt + .012], [q * .06, yt + .002, zt - .034], [0, yt, zt - .014], 0x6F8696); fin([q * .03, yp - .012, zp], [q * .082, yp - .03, zp - .04], [q * .028, yp - .014, zp - .034], 0x6F8696); }
  };
  m('dolU', g => dol(g, .2)); m('dolL', g => dol(g, 0)); m('dolD', g => dol(g, -.2));
  m('bird', g => { g.box(0, 0, 0, .014, .012, .05, 0x3A3E42); g.q(g.v(0, .008, .016, 0, 1, 0, 0x4A4F54, 1, 5, 0, 0), g.v(0, .008, -.016, 0, 1, 0, 0x4A4F54, 1, 5, 0, 0), g.v(.075, .008, -.012, 0, 1, 0, 0x2E3236, 1, 5, 0, 0), g.v(.075, .008, .006, 0, 1, 0, 0x2E3236, 1, 5, 0, 0)); g.q(g.v(0, .008, -.016, 0, 1, 0, 0x4A4F54, 1, 5, 0, 0), g.v(0, .008, .016, 0, 1, 0, 0x4A4F54, 1, 5, 0, 0), g.v(-.075, .008, .006, 0, 1, 0, 0x2E3236, 1, 5, 0, 0), g.v(-.075, .008, -.012, 0, 1, 0, 0x2E3236, 1, 5, 0, 0)); });
  m('gateC', g => { for (let i = 0; i < 7; i++) g.box(0, .11, .05 + i * .1, .014, .02, .1, i & 1 ? 0xF2EFE6 : 0xC2322C); }); m('gateO', g => { for (let i = 0; i < 7; i++) g.box(0, .12 + i * .1, .03, .014, .1, .02, i & 1 ? 0xF2EFE6 : 0xC2322C); });
};

/* ---------- State ---------- */
const tail = new Int32Array(T2 * 8), junction = new Uint8Array(T2), cowAt = new Uint8Array(T); const Q = []; let nid = 1;
const c5 = [0, 0, 0, 0, 0];
A.reset = () => { A.list = []; A.byId = new Map(); A.trains = []; A.metros = []; A.boats = []; A.cows = []; A.follow = null; tail.fill(0); junction.fill(0); cowAt.fill(0); A.kid = null; A.next = 3; A.bang = []; mRev = -1; A.leap = null; };
const LEN = { car: .27, erick: .19, auto: .19, bike: .13, cycle: .11, bus: .6, truck: .46, amb: .29, engine: .4 }, SPD = { car: 1, erick: .68, auto: .78, bike: 1.12, cycle: .46, bus: .74, truck: .7, amb: 1.7, engine: 1.7 };
const LANE = [0, .075, .15, .3], LANE2 = [0, .075, .15, .13], KERB = [0, .195, .365, .455], ONE = [.13, .3, -.13, -.3];
const dirB = W.side, roadOf = t => t < T ? D.ROAD[W.road[t]] : D.FLYR[W.lev[t & TM]] || D.FLYR[1];
/* How far from the middle of the road this vehicle drives */
const laneAt = (v, t) => { if (W.oneOut(t) >= 0) return t >= T ? (v.lane & 2 ? -.095 : .095) : W.road[t] === 3 ? ONE[v.lane] : W.road[t] === 2 ? (v.lane & 2 ? -.15 : .15) : 0; if (t >= T) return .095; const c = W.road[t]; return c === 3 ? (v.sub || W.ramp[t] ? .3 : .13) : LANE[c]; };
/* Out of sight: anywhere in a tunnel past its mouth */
const buried = (t, a, b, s) => { if (t < T || W.lev[t & TM] !== 2) return false; const l = W.low(t & TM); return l < 0 || (a === l ? s > .5 : b === l ? s < .5 : true); };

/* ---------- Trips ---------- */
A.drive = (kind, P, o) => {
  if (!P || P.length < 2) return null;
  const c = kind === 'car' ? CAR : kind === 'bus' ? BUS : kind === 'truck' ? TRUCK : kind === 'erick' ? BUS : SHIRT;
  const v = Object.assign({ id: nid++, kind, P, i: 0, s: .5, v: 0, sub: kind === 'bike' || kind === 'car' ? (rnd() < .5 ? 1 : 0) : 0, col: c[Math.floor(rnd() * c.length)], ph: rnd(), lane: Math.floor(rnd() * 4), stuck: 0, key: -1, ahead: 0, x: 0, y: 0, z: 0, a: 0, len: LEN[kind], fade: 0 }, o);
  enter(v); A.list.push(v); A.byId.set(v.id, v); place(v); return v;
};
A.stroll = (t, o) => {         // somebody on foot, wandering the footpaths
  const m = W.rm[t]; if (!m) return null; const fem = rnd() < .45, L = []; for (let d = 0; d < 4; d++) if (m >> d & 1) L.push(d); const d = L[Math.floor(rnd() * L.length)];
  const v = Object.assign({ id: nid++, kind: o && o.kid ? 'kid' : fem ? 'woman' : 'man', foot: 1, t, a0: -1, b0: d, s: rnd(), side: rnd() < .5 ? 1 : -1, v: .2 + rnd() * .14, col: (fem ? SAREE : SHIRT)[Math.floor(rnd() * 7)], ph: rnd(), life: 14 + rnd() * 26, x: 0, y: 0, z: 0, a: 0, fade: 0, jit: (rnd() - .5) * .06 }, o);
  A.list.push(v); A.byId.set(v.id, v); placeF(v); return v;
};
function enter(v) {
  const t = v.P[v.i], n = v.P[v.i + 1], d = n === undefined ? (v.i ? dirB(v.P[v.i - 1], t) : 0) : dirB(t, n), k = keyOf(v, t, d); v.key = k; v.ahead = tail[k]; tail[k] = v.id;
  v.jn = W.deg(W.rm[t]) > 2; if (v.jn) junction[t]++; v.len1 = v.i === 0 || n === undefined ? .5 : v.jn ? ((dirB(v.P[v.i - 1], t) ^ d) & 1 ? .8 : 1) : U.clamp(W.len[t] * 1.04, .2, 1.25);
}
/* Vehicles in the same lane of the same piece of road queue behind each other */
const keyOf = (v, t, d) => { const o = W.oneOut(t) >= 0; return o ? t * 8 + (v.lane & 2 ? d ^ 2 : d) * 2 + (W.road[t] === 3 && t < T ? v.lane & 1 : 0) : t * 8 + d * 2 + (W.road[t] === 3 && t < T && !W.ramp[t] ? v.sub : 0); };
const leave = v => { const t = v.P[v.i]; if (v.jn && junction[t]) junction[t]--; v.jn = false; };
const alive = id => { const q = A.byId.get(id); return q && !q.dead ? q : null; };
const kill = v => { if (v.dead) return; v.dead = 1; if (!v.foot) leave(v); A.byId.delete(v.id); };
A.kill = kill;
A.green = (t, d) => { const j = W.junc[t]; if (j === 1) return ((A.time / 3.4 + (t * 7 % 10) / 10) % 2 < 1) === !(d & 1); return junction[t] < (j === 2 ? 4 : W.road[t] === 3 ? 3 : 2); };

function drive(v, dt) {
  const P = v.P, t = P[v.i], last = v.i >= P.length - 1; if (!W.road[t]) return kill(v);
  let vm = roadOf(t).v * SPD[v.kind] * (v.fast ? 1 : U.clamp(1.25 - S.vc[t] * .42, .3, 1.1)); if (cowAt[t] && !v.fast) vm *= .32; if (S.fl[t]) vm *= .3; if (S.fog > .4) vm *= .75;
  let gap = 9; const L = v.len1; let q = v.ahead ? alive(v.ahead) : null;
  if (q && q.key === v.key && q !== v) gap = (q.s - v.s) * L - (q.len + v.len) / 2; else v.ahead = 0;
  if (!last) {
    const n = P[v.i + 1]; if (!W.road[n]) { v.P = P.slice(0, v.i + 1); return; }
    if (gap > .5) { let far = (1 - v.s) * L; for (let j = 1; j < 4 && far < .9; j++) { const m = P[v.i + j], n2 = P[v.i + j + 1]; if (m === undefined || !W.road[m]) break; const d = n2 === undefined ? dirB(P[v.i + j - 1], m) : dirB(m, n2), k = keyOf(v, m, d), h = alive(tail[k]); if (h && h.key === k && h !== v) { gap = Math.min(gap, far + h.s * h.len1 - (h.len + v.len) / 2); break; } far += W.len[m]; } }
    if (v.s < .93 && !v.fast) { const stop = (.93 - v.s) * L - v.len * .5; if (W.deg(W.rm[n]) > 2 && W.road[n] > 1 && !A.green(n, dirB(t, n)) && v.stuck < 9) gap = Math.min(gap, stop); if (W.rail[n] && !W.xing[n] && A.shut && A.shut.has(n)) { gap = Math.min(gap, stop - .06); v.stuck = Math.min(v.stuck, 5); } }
  }
  if (v.wait > 0) { v.wait -= dt; vm = 0; }
  const want = Math.min(vm, Math.max(0, (gap - .05) * 3.2)); v.v += U.clamp(want - v.v, -4 * dt, 1.6 * dt); if (v.v < 0) v.v = 0;
  if (v.v < .03 && !(v.wait > 0)) { v.stuck += dt; if (v.stuck > 14 && !v.star) { v.fade = Math.max(v.fade, .01); } } else v.stuck = 0; if (v.fade) { v.fade += dt; if (v.fade > .6) return kill(v); }
  v.s += v.v * dt / L;
  if (last && v.s >= .5) { v.s = .5; return arrive(v); }
  if (v.s >= 1) { v.s -= 1; leave(v); v.i++; enter(v); v.s = Math.min(.95, v.s * L / v.len1); if (v.kind === 'bus' && W.stop[P[v.i]] && !(v.wait > 0)) v.wait = 1.6; }
  place(v);
}
function place(v) {
  const P = v.P, t = P[v.i], a = v.i ? dirB(t, P[v.i - 1]) : -1, b = v.i < P.length - 1 ? dirB(t, P[v.i + 1]) : -1; let s = v.s; if (a < 0) s = (s - .5) * 2; else if (b < 0) s = s * 2;
  W.curve(W.rm, t, a, b, U.sat(s), c5); const off = laneAt(v, t); v.hid = buried(t, a, b, a < 0 || b < 0 ? 1 : s);
  if (v.off === undefined) v.off = off; v.off += (off - v.off) * .12; v.x = c5[0] + c5[4] * v.off; v.z = c5[2] - c5[3] * v.off; v.y = c5[1] + .02; const g = Math.atan2(c5[3], c5[4]); let e = g - v.a; while (e > Math.PI) e -= 6.28319; while (e < -Math.PI) e += 6.28319; v.a += v.v < 0 ? 0 : e * (v.fresh ? .35 : 1); v.fresh = 1;
}
function placeF(v) {
  let s = v.s; if (v.a0 < 0 && v.b0 < 0) s = .5; W.curve(W.rm, v.t, v.a0, v.b0, U.sat(s), c5); v.hid = buried(v.t, v.a0, v.b0, s); const o = v.t >= T ? .15 * v.side : (KERB[W.road[v.t]] || .2) * v.side + v.jit; v.x = c5[0] + c5[4] * o; v.z = c5[2] - c5[3] * o; v.y = c5[1] + .012; v.a = Math.atan2(c5[3], c5[4]);
}
function foot(v, dt) {
  if (!W.road[v.t]) return kill(v); v.life -= dt; if (v.life < 0 && !v.star) { v.fade += dt; if (v.fade > .8) return kill(v); }
  v.s += v.v * dt * (v.a0 < 0 || v.b0 < 0 ? 2 : 1);
  if (v.s >= 1) {
    if (v.path) { const i = v.path.indexOf(v.t); if (i >= v.path.length - 1 || i < 0) { v.s = 1; return arrive(v); } const n = v.path[i + 1]; v.a0 = dirB(n, v.t); v.t = n; const m = v.path[i + 2]; v.b0 = m === undefined ? -1 : dirB(n, m); v.s = 0; placeF(v); return; }
    if (v.b0 < 0) { v.b0 = v.a0; v.a0 = -1; v.side *= -1; v.s = 0; return; } const n = W.nbr(v.t & TM, v.b0); if (v.t >= T || n < 0 || !W.road[n] || W.wet(n)) { v.a0 = v.b0; v.b0 = -1; v.s = 0; v.side *= -1; return kill(v); }
    v.a0 = v.b0 ^ 2; v.t = n; const L = []; for (let d = 0; d < 4; d++) if (W.rm[n] >> d & 1 && d !== v.a0) L.push(d); v.b0 = L.length ? L[Math.floor(rnd() * L.length)] : -1; v.s = 0;
  }
  placeF(v);
}
function arrive(v) {
  if (v.kind === 'bus' && !v.star) { const s = A.stops; if (s.length > 1) { const P = S.path(v.P[v.P.length - 1], s[Math.floor(rnd() * s.length)]); if (P && P.length > 2) { leave(v); v.P = P; v.i = 0; v.s = .5; v.wait = 2; enter(v); return; } } }
  if (A.follow && A.follow.v === v) A.follow.arrived(); kill(v);
}

/* ---------- Who goes where, by the hour ---------- */
const RUSH = [.05, .03, .03, .04, .1, .3, .55, .85, 1, 1, .8, .7, .72, .7, .66, .7, .82, 1, 1, .95, .75, .5, .3, .14];
let homes = [], shops = [], mills = [], homeRev = -1;
const lists = () => { const k = W.rev.b + S.pop; if (k === homeRev) return; homeRev = k; homes = []; shops = []; mills = []; A.stops = []; for (let b = 0; b < W.nb; b++) { if (W.bs[b] !== 1 || W.ba[b] < 0) continue; const ty = W.bt[b]; if (ty === 1 && W.bo[b] > 0) homes.push(b); else if (ty === 2 || ty === ID.gol || ty === ID.chaat) shops.push(b); else if (ty === 3 && W.be[b] > 2) mills.push(b); } for (let t = 0; t < T; t++) if (W.stop[t] && W.road[t] > 1) A.stops.push(t); };
const near = (L, r) => { for (let i = 0; i < 14; i++) { const b = L[Math.floor(rnd() * L.length)]; if (Math.abs(W.bx[b] - cam.x) < r && Math.abs(W.bz[b] - cam.z) < r) return b; } return L[Math.floor(rnd() * L.length)]; };
const onScreen = t => { const p = R.project((t % N) + .5, .2, ((t & TM) / N | 0) + .5); return p && p[0] > -20 && p[1] > -20 && p[0] < R.cw + 20 && p[1] < R.ch + 20; };
function spawnCar() {
  const h = S.hr(), view = U.clamp(cam.d * .8, 14, 60); let P = null, kind = 'car', o = {};
  if (h < 5 && rnd() < .6 || rnd() < .13) { if (!mills.length) return; const m = near(mills, view), e = W.map.road[0], ends = [e[0], e[e.length - 1]].map(p => p[1] * N + p[0]).filter(t => W.road[t]); if (!ends.length) return; P = S.path(W.ba[m], ends[Math.floor(rnd() * ends.length)], true); if (P && rnd() < .5 && !W.anyOne) P.reverse(); if (P && P.some(t => W.road[t] < 2) && P.length > 60) P = null; kind = 'truck'; o = { to: 'Goods run', b: m }; }
  else {
    if (!homes.length) return; const b = near(homes, view), k = Math.floor(rnd() * W.bo[b]), p = S.person(b, k); let a = W.ba[b], z = -1, why = '';
    if (p.work >= 0 && (h < 12 || h > 15.5) && rnd() < .85) { z = W.ba[p.work]; why = h < 12 ? 'Going to work' : 'Going home'; if (h > 15.5) [a, z] = [z, a]; kind = S.modeOf(a, z, p.d || 99, rnd()); }
    else if (shops.length) { const s = near(shops, view); z = W.ba[s]; why = rnd() < .5 ? 'Going to the bazaar' : 'Coming back from the bazaar'; if (why[0] === 'C') [a, z] = [z, a]; kind = rnd() < .4 ? 'bike' : rnd() < .5 ? 'erick' : 'car'; }
    if (z < 0 || a < 0) return; if (kind === 'walk' || kind === 'metro' || kind === 'bus') { if (kind !== 'walk' || cam.d > 40 || walkers > 120) return; const Q2 = S.path(a, z); if (Q2 && Q2.length > 1) A.stroll(a, { path: Q2, a0: -1, b0: dirB(Q2[0], Q2[1]), s: 0, life: 99, pb: b, pk: k, why, kind: p.fem ? 'woman' : 'man', col: (p.fem ? SAREE : SHIRT)[p.seed % 7] }); return; }
    if (kind === 'erick' && rnd() < .3) kind = 'auto'; P = S.path(a, z); o = { pb: b, pk: k, why };
  }
  if (!P || P.length < 3) return; if (P.length > 9 && (cam.d > 16 || onScreen(P[0]) === false)) { let i = 0; for (let q = 0; q < 5; q++) { const j = Math.floor(rnd() * (P.length - 3)); if (!onScreen(P[j]) || cam.d > 70) { i = j; break; } } if (i) P = P.slice(i); }
  A.drive(kind, P, o);
}
let walkers = 0, cars = 0;
function population(dt) {
  lists(); cars = walkers = 0; for (const v of A.list) v.foot ? walkers++ : cars++; const h = S.hr(), r = U.lerp(RUSH[Math.floor(h)], RUSH[(Math.floor(h) + 1) % 24], h % 1) * (1 - S.rain * .35), zoom = U.clamp(1.3 - cam.d / 150, .35, 1);
  const want = Math.min(A.max, S.pop * .055 + 2) * r * U.lerp(zoom, 1, .3); let k = 0; while (cars + k < want && k < 3 && S.pop > 8) { spawnCar(); k++; }
  const wf = cam.d > 46 ? 0 : Math.min(150, S.pop * .09) * U.clamp(r * 1.15, .06, 1) * U.clamp(1.5 - cam.d / 34, .2, 1); let q = 0;
  while (walkers + q < wf && q < 4) { q++; const L = rnd() < .55 && shops.length ? shops : homes; if (!L.length) break; const b = near(L, U.clamp(cam.d * .75, 8, 26)); if (Math.abs(W.bx[b] - cam.x) < 34 && Math.abs(W.bz[b] - cam.z) < 34) { const hb = W.bt[b] === 1 ? b : near(homes, 16); if (hb >= 0) { const pk = Math.floor(rnd() * W.bo[hb]), p = S.person(hb, pk); A.stroll(W.ba[b], { pb: hb, pk, why: L === shops ? 'Out shopping' : 'Out for a walk', kind: p.age < 13 ? 'kid' : p.fem ? 'woman' : 'man', col: (p.fem ? SAREE : SHIRT)[p.seed % 7], v: p.age > 60 ? .15 : .2 + rnd() * .12 }); } } }
  const nb = S.busQ > 0 ? Math.min(14, 2 + Math.floor(S.busR / 60)) : 0; if (nb && A.stops.length > 1) { const c = A.list.filter(v => v.kind === 'bus').length; if (c < nb && rnd() < .06) { const s = A.stops, a = s[Math.floor(rnd() * s.length)], b = s[Math.floor(rnd() * s.length)]; const P = a !== b && S.path(a, b); if (P && P.length > 2) A.drive('bus', P, { to: 'City bus' }); } }
  /* stray cows */
  const nc = Math.max(0, Math.round(S.cows || 0)); while (A.cows.length > nc) { const c = A.cows.pop(); cowAt[c.t] = 0; } if (A.cows.length < nc && homes.length) { const t = W.ba[homes[Math.floor(rnd() * homes.length)]]; if (W.road[t] && !cowAt[t]) { cowAt[t] = 1; A.cows.push({ t, x: (t % N) + .5 + (rnd() - .5) * .4, z: (t / N | 0) + .5 + (rnd() - .5) * .4, a: rnd() * 6.28, w: rnd() * 20, k: rnd() < .7 ? 'cow' : 'cow2' }); } }
  for (const c of A.cows) { c.w -= dt; if (c.w < 0) { if (c.go) { c.go = 0; c.w = 8 + rnd() * 26; } else { const L = []; for (let d = 0; d < 4; d++) if (W.rm[c.t] >> d & 1) L.push(d); if (L.length && rnd() < .7) { const n = W.nbr(c.t, L[Math.floor(rnd() * L.length)]); if (n >= 0 && !cowAt[n] && W.road[n] && !W.wet(n)) { cowAt[c.t] = 0; c.t = n; cowAt[n] = 1; c.tx = (n % N) + .5 + (rnd() - .5) * .5; c.tz = (n / N | 0) + .5 + (rnd() - .5) * .5; c.go = 1; c.w = 14; } } else c.w = 6; } } if (c.go) { const dx = c.tx - c.x, dz = c.tz - c.z, l = Math.hypot(dx, dz); if (l < .03) { c.go = 0; c.w = 8 + rnd() * 30; } else { c.a = Math.atan2(dx, dz); c.x += dx / l * dt * .09; c.z += dz / l * dt * .09; } } }
}

/* ---------- Trains and the phatak ---------- */
const PATHS = () => { const L = W.lines || []; if (!L.length) return []; if (L.length < 2) return [L[0]]; const j = L[0].indexOf(L[1][0]); return j < 0 ? [L[0]] : [L[0], L[0].slice(0, j + 1).concat(L[1].slice(1))]; };
A.at = (P, mask, u, out) => { const i = Math.floor(u); if (i < 0 || i >= P.length) return null; const a = i ? dirB(P[i], P[i - 1]) : dirB(P[i], P[i + 1]) ^ 2, b = i < P.length - 1 ? dirB(P[i], P[i + 1]) : a ^ 2; return W.curve(mask, P[i], a, b, u - i, out, true); };
function trains(dt) {
  A.next -= dt; if (A.next < 0 && A.trains.length < 2) { const L = PATHS(); A.next = 26 + rnd() * 30 + S.fog * 30; if (L.length) { const P = L[Math.floor(rnd() * L.length)], g = rnd() < .3, back = rnd() < .5; const st = P.findIndex(t => { const b = W.nbr(t, 0) >= 0 ? W.bid[W.nbr(t, 0)] - 1 : -1; return b >= 0 && W.bt[b] === ID.station; }); A.trains.push({ P: back ? P.slice().reverse() : P, u: 0, v: 2.4, n: g ? 12 : 8, g, stop: st < 0 || g ? -1 : back ? P.length - 1 - st - 3 : st + 7, col: hue(g ? 0x8A4B3A : [0x2F5F9C, 0xB4432F, 0x3E7F86, 0xD9A53A][Math.floor(rnd() * 4)]) }); if (G.Snd) G.Snd.horn(); } }
  A.shut = new Set(); for (const r of A.trains) { const l = r.g ? .6 : .8; if (r.wait > 0) r.wait -= dt; else { let vm = 2.7 * (1 - S.fog * .4); if (r.stop >= 0 && !r.done) { const g = r.stop - r.u; if (g < 5 && g > 0) vm = Math.max(.3, g * .6); if (g <= .05) { r.wait = 6; r.done = 1; } } r.v += U.clamp(vm - r.v, -1.6 * dt, .7 * dt); r.u += r.v * dt; } r.back = r.u - r.n * l - 1; for (let i = Math.max(0, Math.floor(r.back)); i < Math.min(r.P.length, r.u + 7); i++) if (W.road[r.P[i]] && !W.xing[r.P[i]]) A.shut.add(r.P[i]); if (r.back > r.P.length) r.dead = 1; } A.trains = A.trains.filter(r => !r.dead);
}
let mRev = -1;
function metros(dt) {
  if (mRev !== W.rev.metro) {
    mRev = W.rev.metro; A.metros = []; const seen = new Set(); for (let t = 0; t < T; t++) { if (!W.met[t] || seen.has(t)) continue; const comp = [t]; seen.add(t); for (let i = 0; i < comp.length; i++) for (let d = 0; d < 4; d++) if (W.mm[comp[i]] >> d & 1) { const n = W.nbr(comp[i], d); if (!seen.has(n)) { seen.add(n); comp.push(n); } } const st = comp.filter(q => W.met[q] === 2); if (st.length < 2) continue; let e = comp.find(q => W.deg(W.mm[q]) === 1); if (e === undefined) e = comp[0]; const P = [e]; let p = -1, c = e; while (P.length < comp.length) { let n = -1; for (let d = 0; d < 4; d++) if (W.mm[c] >> d & 1) { const q = W.nbr(c, d); if (q !== p && !P.includes(q)) { n = q; break; } } if (n < 0) break; P.push(n); p = c; c = n; } const k = Math.max(1, Math.min(4, Math.floor(P.length / 16))); for (let i = 0; i < k; i++) A.metros.push({ P, u: 2.4 + (P.length - 3) * (i + .3) / k, dir: i & 1 ? -1 : 1, v: 0 }); }
  }
  for (const m of A.metros) { if (m.wait > 0) { m.wait -= dt; continue; } const n = Math.floor(m.u + m.dir * 1.2); let vm = 2.3; m.v += U.clamp(vm - m.v, -3 * dt, 1.1 * dt); const o = Math.floor(m.u - .75 * 1); m.u += m.v * m.dir * dt; const c = Math.floor(m.u - .75); if (c !== o && m.P[c] !== undefined && W.met[m.P[c]] === 2) { m.wait = 2.4; m.v = 0; } if (m.u > m.P.length - .1) { m.u = m.P.length - .1; m.dir = -1; m.wait = 1.5; m.v = 0; } if (m.u < 1.9) { m.u = 1.9; m.dir = 1; m.wait = 1.5; m.v = 0; } }
}

/* ---------- The river's own traffic ---------- */
const rivAt = (u, off) => { const P = W.riv, i = U.clamp(Math.floor(u), 0, P.length - 2), f = u - i, a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [a[0] + dx * f - dz / l * off, a[1] + dz * f + dx / l * off, Math.atan2(dx, dz), l]; };
function water(dt) {
  const n = Math.round(4 + S.river / 14); while (A.boats.length < n) A.boats.push({ u: rnd() * W.riv.length, o: (rnd() - .5) * W.map.half * 1.1, d: rnd() < .5 ? 1 : -1, v: .16 + rnd() * .16, ph: rnd(), c: SHIRT[Math.floor(rnd() * 10)] }); if (A.boats.length > n) A.boats.pop();
  for (const b of A.boats) { const p = rivAt(b.u, b.o); b.u += b.d * b.v * dt / p[3]; if (b.u < 0 || b.u > W.riv.length - 2) b.u = b.u < 0 ? W.riv.length - 3 : 1; }
  if (S.done.dolphin && S.river > 68) { if (!A.leap || A.leap.t > 1) { A.wl = (A.wl || 2) - dt; if (A.wl < 0) { A.wl = 2 + rnd() * 5; let u = 0, bd = 1e9; for (let i = 0; i < 40; i++) { const q = rnd() * (W.riv.length - 2), p = rivAt(q, 0), d = Math.hypot(p[0] - cam.x, p[1] - cam.z); if (d < bd && p[0] > 0 && p[1] > 0 && p[0] < N && p[1] < N) { bd = d; u = q; } } const p = rivAt(u, (rnd() - .5) * 6); A.leap = { t: 0, x: p[0], z: p[1], a: p[2] + (rnd() - .5), n: 1 + Math.floor(rnd() * 3) }; if (G.Snd && bd < 30) G.Snd.splash(); } } else A.leap.t += dt / 1.25; }
}

/* ---------- Following somebody ---------- */
A.go = (p, stage) => {           // send person p on the next leg of their day
  const h = p.b, w = p.work; let a = W.ba[h], b = -1, why = '', dest = -1; lists();
  if (stage === 'work' && w >= 0) { b = W.ba[w]; dest = w; why = 'Going to work'; } else if (stage === 'home') { a = A.follow && A.follow.last >= 0 ? W.ba[A.follow.last] : w >= 0 ? W.ba[w] : a; b = W.ba[h]; dest = h; why = 'Going home'; } else if (shops.length) { a = A.follow && A.follow.last >= 0 ? W.ba[A.follow.last] : a; let s = -1, bd = 1e9; for (let i = 0; i < 30; i++) { const q = shops[Math.floor(rnd() * shops.length)], d = Math.abs(W.bx[q] - W.bx[h]) + Math.abs(W.bz[q] - W.bz[h]); if (d < bd && W.ba[q] !== a) { bd = d; s = q; } } if (s >= 0) { b = W.ba[s]; dest = s; why = 'Going to the bazaar'; } }
  if (a < 0 || b < 0) return null; const P = S.path(a, b); if (!P || P.length < 2) return null; let k = S.modeOf(a, b, P.length * 8, (p.seed >>> 5) % 997 / 997); if (k === 'metro' || k === 'bus') k = k === 'bus' ? 'bus' : 'erick';
  const v = k === 'walk' || P.length < 7 ? A.stroll(a, { path: P, a0: -1, b0: dirB(P[0], P[1]), s: 0, life: 999, star: 1, pb: h, pk: p.k, why, v: .34, kind: p.age < 13 ? 'kid' : p.fem ? 'woman' : 'man', col: (p.fem ? SAREE : SHIRT)[p.seed % 7] }) : A.drive(k, P, { star: 1, pb: h, pk: p.k, why }); return v ? { v, dest, why } : null;
};
A.startFollow = (p, v) => {
  const F = A.follow = { p, v: v || null, last: -1, stage: 'work', hold: 0, state: '', dest: -1 }; if (v) { v.star = 1; F.state = v.why || 'On the way'; F.stage = v.why === 'Going to work' ? 'work' : v.why === 'Going home' ? 'home' : 'shop'; F.dest = F.stage === 'work' ? p.work : F.stage === 'home' ? p.b : -1; }
  F.arrived = () => { F.last = F.dest; F.v = null; F.hold = 3.4; F.state = F.stage === 'work' ? 'At work' : F.stage === 'home' ? 'At home' : 'At the bazaar'; if (A.onFollow) A.onFollow(); };
  F.next = () => { const o = F.stage === 'work' ? (rnd() < .5 ? 'shop' : 'home') : F.stage === 'shop' ? 'home' : p.work >= 0 && rnd() < .8 ? 'work' : 'shop'; const r = A.go(p, o) || A.go(p, o === 'home' ? 'shop' : 'home'); if (r) { F.stage = o; F.v = r.v; F.dest = r.dest; F.state = r.why; } else { F.hold = 6; } if (A.onFollow) A.onFollow(); };
  if (!v) { const r = A.go(p, p.work >= 0 ? 'work' : 'shop'); if (r) { F.v = r.v; F.dest = r.dest; F.state = r.why; F.stage = p.work >= 0 ? 'work' : 'shop'; } else { F.state = 'At home'; F.last = p.b; F.stage = 'home'; F.hold = 5; } }
  S.done.follow = 1; return F;
};
A.pick = (px, py) => {          // the moving thing under a finger
  if (cam.d > 75) return null; let best = null, bd = 30; for (const v of A.list) { if (v.hid) continue; const p = R.project(v.x, v.y + .07, v.z); if (!p) continue; const d = Math.hypot(p[0] - px, p[1] - py); if (d < bd) { bd = d; best = v; } } for (const c of A.cows) { const p = R.project(c.x, W.H(c.x, c.z) + .07, c.z); if (p && Math.hypot(p[0] - px, p[1] - py) < Math.min(bd, 24)) return { cow: c }; } return best;
};
S.onFire = b => { let best = -1, bd = 1e9; for (let q = 0; q < W.nb; q++) if (W.bt[q] === ID.fire && W.bs[q] === 1) { const d = Math.hypot(W.bx[q] - W.bx[b], W.bz[q] - W.bz[b]); if (d < bd) { bd = d; best = q; } } if (best >= 0) { const P = S.path(W.ba[best], W.ba[b]); if (P) A.drive('engine', P, { fast: 1, star: 1, to: 'To the fire' }); } if (G.Snd) G.Snd.siren(); };

/* ---------- Step and draw ---------- */
A.step = (dt, k) => {
  if (dt > .1) dt = .1; A.time += dt * k; const d = dt * k; if (k > 0) { population(d); const n = d > .045 ? 2 : 1; for (let j = 0; j < n; j++) for (const v of A.list) if (!v.dead) v.foot ? foot(v, d / n) : drive(v, d / n); if (A.list.some(v => v.dead)) A.list = A.list.filter(v => !v.dead); trains(d); metros(d); water(d); }
  if (S.lost && !A.kid && shops.length) { const s = shops[(S.lost.seed) % shops.length]; if (W.ba[s] >= 0) A.kid = A.stroll(W.ba[s], { kid: 1, life: 9999, star: 1, v: .13, col: [.95, .1, .08], lost: 1 }); } if (!S.lost && A.kid) { kill(A.kid); A.kid = null; } if (A.kid && A.kid.dead) A.kid = null;
  const F = A.follow; if (F && !F.v) { F.hold -= d; if (F.hold < 0) F.next(); } if (F && F.v && F.v.dead) { F.v = null; F.hold = 1; }
};
A.pos = () => { const F = A.follow; if (!F) return null; if (F.v) return [F.v.x, F.v.z]; const b = F.last >= 0 && W.bt[F.last] ? F.last : F.p.b; return [W.bx[b] + W.bw[b] / 2, W.bz[b] + W.bh[b] / 2]; };
const fk = (x, y, z, s, c, a) => R.puff(1, x, y, z, s, c[0], c[1], c[2], a);
A.draw = t => {
  R.clearInst(); R.clearPuff(); const n = R.env.night || 0, far = cam.d > 90, lite = R.q === 0, vr = U.clamp(cam.d * 1.7, 24, 140);
  for (const v of A.list) { if (v.hid || Math.abs(v.x - cam.x) > vr || Math.abs(v.z - cam.z) > vr) continue; const f = v.fade ? Math.max(.05, 1 - v.fade * 1.4) : 1; R.put(v.kind, v.x, v.y - (1 - f) * .15, v.z, v.a, v.col[0], v.col[1], v.col[2], v.v < .02 && v.foot ? 0 : v.ph);
    if (n > .25 && !v.foot && !far && v.kind !== 'cycle') R.puff(1, v.x + Math.sin(v.a) * v.len * .5, v.y + .012, v.z + Math.cos(v.a) * v.len * .5, .3, .62, .52, .34, n * .5, 1, v.a, 1); if (v.fast && Math.sin(t * 14) > 0) fk(v.x, v.y + .2, v.z, .28, v.kind === 'amb' ? [.2, .4, 1] : [1, .2, .1], .8); if (v.lost) fk(v.x, v.y + .1, v.z, .16 + .05 * Math.sin(t * 5), [1, .3, .2], .35); }
  if (!far) for (const c of A.cows) R.put(c.k, c.x, W.H(c.x, c.z) + .015, c.z, c.a, 1, 1, 1, 0);
  for (const r of A.trains) { const l = r.g ? .6 : .8; for (let i = 0; i <= r.n; i++) { const u = r.u - (i ? .78 + (i - 1) * l + l * .5 - .1 : 0) - .4, p = A.at(r.P, W.lm, u, c5); if (!p) continue; const a = Math.atan2(p[3], p[4]); R.put(i ? r.g ? 'goods' : 'coach' : 'loco', p[0], p[1] + .02, p[2], a, r.col[0], r.col[1], r.col[2], 0); if (!i && n > .2) R.puff(1, p[0] + p[3] * .4, p[1] + .05, p[2] + p[4] * .4, 1.3, .8, .7, .45, n * .6, 1, a, 1); } }
  for (const m of A.metros) for (let i = 0; i < 3; i++) { const p = A.at(m.P, W.mm, m.u - i * .75 - .02, c5); if (p) R.put('mcar', p[0], p[1] + X.METY + .012, p[2], Math.atan2(p[3], p[4]) + (m.dir < 0 && i === 2 ? Math.PI : 0), 1, 1, 1, 0); }
  for (let q = 0; q < W.lines.length; q++) for (const x of crossings()) { const ns = W.lm[x] === 5, cx = (x % N) + .5, cz = (x / N | 0) + .5, y = W.H(cx, cz), c = A.shut && A.shut.has(x); for (const s of [-1, 1]) R.put(c ? 'gateC' : 'gateO', cx + (ns ? .36 * s : -.44 * s), y, cz + (ns ? .44 * s : .36 * s) * 1, ns ? (s > 0 ? Math.PI : 0) : (s > 0 ? Math.PI / 2 : -Math.PI / 2), 1, 1, 1, 0); if (q === 0) break; }
  if (cam.d < 90) for (const b of A.boats) { const p = rivAt(b.u, b.o); if (p[0] < 0 || p[1] < 0 || p[0] > N || p[1] > N) continue; R.put('boat', p[0], S.level + .012 + Math.sin(t * 1.3 + b.ph * 9) * .006, p[1], p[2] + (b.d < 0 ? Math.PI : 0) + Math.sin(t * .6 + b.ph * 7) * .08, b.c[0], b.c[1], b.c[2], 0); if (n > .3) fk(p[0], S.level + .1, p[1], .13, [1, .6, .2], n * .8); }
  const L = A.leap; if (L && L.t <= 1) for (let i = 0; i < L.n; i++) { const f = L.t * 1.4 - i * .16; if (f < 0 || f > 1) continue; const d = f * 1.1 - .5, o = i * .24 - .2, y = Math.sin(f * Math.PI) * .36 - .06, sx = Math.sin(L.a), sz = Math.cos(L.a), x = L.x + sx * d + sz * o, z = L.z + sz * d - sx * o; R.put(f < .36 ? 'dolU' : f < .62 ? 'dolL' : 'dolD', x, S.level + y, z, L.a, 1, 1, 1, 0); if (f < .16 || f > .86) for (let k = 0; k < 5; k++) R.puff(0, x + (U.h01(k, i) - .5) * .25, S.level + .03 + U.h01(i, k) * .1, z + (U.h01(k, 9 + i) - .5) * .25, .07, .85, .92, .95, .5); }
  /* sky life */
  if (cam.d < 70) { const day = 1 - n; for (let i = 0; i < 11 * day; i++) { const a = t * .22 + i * .23 + Math.sin(i * 7) * .4, r = 3.4 + Math.sin(i * 3.1) * 1.1 + Math.sin(t * .3 + i) * .4, cx = cam.x + Math.sin(t * .013) * 8, cz = cam.z + Math.cos(t * .017) * 8; R.put('bird', cx + Math.cos(a) * r, 2.7 + Math.sin(t * .5 + i * 2) * .3 + cam.d * .03, cz + Math.sin(a) * r, -a, 1, 1, 1, U.h01(i, 3)); } }
  const fest = S.fest ? S.fest.k : '';
  if ((fest === 'kites' || fest === 'azadi') && n < .5) for (let i = 0; i < 46; i++) { const h = U.h2(i, 77), x = cam.x + ((h & 255) / 255 - .5) * cam.d * 1.9, z = cam.z + ((h >> 8 & 255) / 255 - .5) * cam.d * 1.9; const c = fest === 'azadi' ? [[1, .6, .2], [.97, .97, .95], [.12, .53, .2]][i % 3] : [[.9, .2, .3], [.98, .8, .15], [.2, .6, .85], [.3, .7, .4], [.95, .45, .75]][i % 5]; R.puff(0, x + Math.sin(t * .7 + i) * .5, 1.7 + (h >> 16 & 255) / 255 * 2.4 + Math.sin(t * 1.1 + i * 2) * .25, z + Math.cos(t * .5 + i) * .4, .11, c[0], c[1], c[2], 1, 1.2, 0, 0, 1); }
  if (fest === 'holi' && n < .5 && homes.length) for (let i = 0; i < 26; i++) { const e = Math.floor(t * .35 + i * .37), f = (t * .35 + i * .37) % 1, b = homes[U.h2(i, e) % homes.length], c = [[.95, .15, .5], [.98, .75, .1], [.2, .7, .35], [.3, .45, .95], [.95, .4, .1]][U.h2(e, i) % 5]; if (Math.abs(W.bx[b] - cam.x) < 30) for (let k = 0; k < 3; k++) R.puff(0, W.bx[b] + .5 + (U.h01(i, k) - .5) * .9, .3 + f * .5 + k * .1, W.bz[b] + 1 + (U.h01(k, i) - .5) * .5, .12 + f * .5, c[0], c[1], c[2], (1 - f) * .5); }
  if (fest === 'diwali' && n > .6 && S.hr() > 18.4 && S.hr() < 23.6 && S.pop > 30) fireworks(t); else A.bang.length = 0;
  /* smoke from chimneys near the camera, lamp halos, fires */
  for (const c of R.visChunks || []) {
    const ox = c.x * 16, oz = c.z * 16; if (c.dist > (lite ? 30 : 95)) continue;
    for (const [x, y, z, r] of c.smoke) { const w = r < 0, k = lite ? 3 : w ? 6 : 5, m = Math.min(1.7, .5 + Math.abs(r) * .6); for (let j = 0; j < k; j++) { const f = (t * .1 + j / k + x * .37) % 1; R.puff(0, ox + x + f * f * 1.5 * m + Math.sin(f * 5 + j) * .05, y + f * 1.2 * m, oz + z + f * .55 * m, (.05 + f * .36) * m, w ? .9 : .3, w ? .92 : .28, w ? .94 : .27, (1 - f) * (w ? .4 : .44) * Math.min(1, f * 6)); } }
    if (n > .2 && c.lod && !lite && cam.d < 60) for (const l of c.lamps || []) R.puff(1, ox + l[0], l[1], oz + l[2], .2, 1, .72, .36, n * .34);
  }
  for (let b = 0; b < W.nb; b++) if (W.bs[b] === 3 && W.bt[b]) { const x = W.bx[b] + W.bw[b] / 2, z = W.bz[b] + W.bh[b] / 2, y = W.H(x, z) + R.heightB(b) * .7; for (let i = 0; i < 9; i++) { const f = (t * .9 + i / 9) % 1; fk(x + Math.sin(i * 4 + t) * .22, y + f * .6, z + Math.cos(i * 5) * .22, .26 * (1 - f * .5), [1, .5 - f * .3, .1], (1 - f) * .9); R.puff(0, x + f * .5 + Math.sin(i) * .1, y + .4 + f * 1.4, z, .2 + f * .5, .13, .12, .12, (1 - f) * .6); } }
};
let xr = -1, xl = []; const crossings = () => { if (xr !== W.rev.road) { xr = W.rev.road; xl = []; for (let t = 0; t < T; t++) if (W.rail[t] && W.road[t] && !W.xing[t]) xl.push(t); } return xl; }; A.crossings = crossings;
const FC = [[1, .75, .3], [1, .25, .3], [.35, 1, .5], [.4, .6, 1], [1, .4, .95], [1, .95, .8]];
function fireworks(t) {
  if (A.bang.length < 7 && rnd() < .09) { const r = U.clamp(cam.d * .7, 6, 34); A.bang.push({ t0: t, x: cam.x + (rnd() - .5) * r * 2, z: cam.z + (rnd() - .5) * r * 2, h: 2.4 + rnd() * 2.6 + cam.d * .03, c: FC[Math.floor(rnd() * 6)], s: rnd() * 99, k: .7 + rnd() * .7, p: 0 }); }
  A.bang = A.bang.filter(b => t - b.t0 < 3.1 && t >= b.t0); for (const b of A.bang) { const u = t - b.t0; if (u < .8) { const f = u / .8; fk(b.x, b.h * f * (2 - f), b.z, .08, [1, .8, .4], 1); continue; } if (!b.p) { b.p = 1; if (G.Snd) G.Snd.pop(); } const f = (u - .8) / 2.3, e = 1 - Math.pow(1 - Math.min(1, f * 1.5), 3); for (let i = 0; i < 30; i++) { const a = i * 2.39996 + b.s, y = 1 - (i + .5) / 30 * 2, q = Math.sqrt(1 - y * y), R1 = 1.25 * b.k * e; fk(b.x + Math.cos(a) * q * R1, b.h + y * R1 - f * f * .9, b.z + Math.sin(a) * q * R1, .085 * (1 - f * .6), b.c, (1 - f) * (.7 + .6 * Math.sin(i * 9 + t * 30))); } if (f < .12) fk(b.x, b.h, b.z, 1.4, b.c, (.12 - f) * 5); }
}
})();
