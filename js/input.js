'use strict';
/* Nagar: fingers, mouse and keys. */
(function () {
const G = globalThis.G, { U, D, W, S, R, A, UI } = G, N = D.N, T = N * N, TM = T - 1, cam = R.cam, ID = D.T;
const I = G.Input = { keys: {}, vx: 0, vz: 0, tilt: 0 };
const P = new Map(); let mode = '', two = null, cv = null;
const COL = { ok: [.25, .85, .75], bad: [.95, .25, .2], sun: [1, .78, .12], dug: [.62, .42, .95], air: [.16, .42, 1] };
const at = (x, y) => { const g = R.ground(x, y); return g ? [U.clamp(Math.floor(g[0]), 0, N - 1), U.clamp(Math.floor(g[1]), 0, N - 1), g[0], g[1]] : null; };
const kindOf = () => (D.TOOLS[UI.tool] || {}).kind || 'place';

/* ---------- Tools ---------- */
const spots = () => { const k = UI.tool, L = [], r = U.clamp(cam.d * 1.1, 14, 70); for (let t = 0; t < T; t++) { if (!W.road[t] && !W.met[t]) continue; if (Math.abs(t % N - cam.x) > r || Math.abs((t / N | 0) - cam.z) > r) continue; if (I.fits(k, t)) L.push(t); } return L; };
I.fits = (k, t) => { const j = W.road[t] && W.deg(W.rm[t]) > 2; if (k === 'signal') return j && W.junc[t] !== 1; if (k === 'circle') return j && W.road[t] > 1 && W.junc[t] !== 2; if (k === 'rob') { if (!(W.road[t] && W.rail[t] && !W.xing[t]) || W.lev[t] === 1) return false; for (let d = 0; d < 4; d++) if (W.rm[t] >> d & 1) { const n = W.nbr(t, d); if (W.rail[n] || W.deg(W.rm[n]) > 2) return false; } return true; } if (k === 'stop') return W.road[t] > 1 && !W.stop[t] && !W.ramp[t] && !W.rail[t] && !W.wet(t) && W.deg(W.rm[t]) === 2; if (k === 'mstn') { const m = W.mm[t]; return W.met[t] === 1 && W.lev[t] !== 1 && (m === 5 || m === 10 || W.deg(m) === 1) && !W.wet(t); } return false; };
const PULL = { signal: ['junc', 1], circle: ['junc', 2], rob: ['xing', 1], stop: ['stop', 1], mstn: ['met', 2] };
I.tapAt = (k, t) => {
  const d = D.TOOLS[k]; if (!S.open(d)) return UI.toast('info', d.n + ' opens at ' + U.num(d.at) + ' people'); if (!I.fits(k, t)) return UI.toast('info', k === 'rob' ? 'It needs straight road on both sides of the tracks' : 'It does not fit here'); if (!S.can(d.cost)) return broke(d.cost);
  W.begin(); W.setTile(PULL[k][0], t, PULL[k][1]); S.pay(d.cost); W.commit(d.cost); if (k === 'signal' || k === 'circle') S.done.junc++; if (k === 'rob') S.done.rob++; if (k === 'mstn') S.log.push(Math.min(255, S.t / 24 | 0), 210, t % N, t / N | 0, 2, 0); if (G.Snd) G.Snd.place(); buzz(); S.refresh(); UI.refresh(); UI.hud();
};
const broke = c => { if (G.Snd) G.Snd.no(); UI.toast('bad', 'Not enough money', 'You need ' + U.money(c - S.money) + ' more. Tap for a loan.', { open: 'budget' }); };
const buzz = () => { try { if (navigator.vibrate) navigator.vibrate(9); } catch (e) { } };
/* Tunnels are only drawn while you can do something with them */
const dug = () => { const L = []; for (let t = 0; t < T; t++) if (W.lev[t] === 2 && !W.ramp[t]) L.push([t, ...COL.dug, .5, 1]); return L; };
I.mark = () => { const k = UI.tool; if (!k) return; if (!UI.dr && (k === 'tunnel' || k === 'clear')) return R.setTiles(dug()); if (kindOf() === 'tap') R.setTiles(spots().map(t => [t, ...COL.sun, .62])); else if (!UI.dr && kindOf() === 'bank') { const L = [], r = U.clamp(cam.d * 1.1, 14, 60); for (let t = 0; t < T; t++) if (W.kind[t] === 2 && !W.wall[t] && Math.abs(t % N - cam.x) < r && Math.abs((t / N | 0) - cam.z) < r) L.push([t, ...COL.sun, .3]); R.setTiles(L); } };

const begin = (x, y) => { const g = at(x, y); if (!g) return; const k = kindOf(); UI.dr = { k, x0: g[0], z0: g[1], raw: [[g[2], g[3]]], set: new Set(), last: null }; move(x, y); };
/* The finger's trail. Sliding back along it rubs it out again. */
const trail = (L, x, z) => {
  const e = L[L.length - 1], l = Math.hypot(x - e[0], z - e[1]); if (l < .12) return false; let s = l;
  for (let i = L.length - 1; i > 0; i--) { s += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); if (s > 9) break; if (s > 1.6 && Math.hypot(L[i - 1][0] - x, L[i - 1][1] - z) < .42) { L.length = i; break; } }
  const a = L[L.length - 1], n = Math.floor(Math.hypot(x - a[0], z - a[1]) / .5); for (let i = 1; i <= n; i++) L.push([a[0] + (x - a[0]) * i / (n + 1), a[1] + (z - a[1]) * i / (n + 1)]); L.push([x, z]); return true;
};
const under = L => [].concat(...L.map(b => { const o = []; for (let j = 0; j < W.bh[b]; j++) for (let i = 0; i < W.bw[b]; i++) o.push([(W.bz[b] + j) * N + W.bx[b] + i, ...COL.bad, .5]); return o; }));
const drawRoad = (q, g, d) => {
  const fly = q.k === 'fly', mode = fly && UI.rmode !== 'line' ? 'free' : UI.rmode, moved = trail(q.raw, g[2], g[3]); if (!moved && q.plans) return; const one = UI.one; let plans, note = '';
  if (mode === 'change') {
    q.C = q.C || []; const a = W.grab(g[2], g[3]), C = q.C; if (a.n >= 0 && a.n < T && C[C.length - 1] !== a.t) { const i = C.indexOf(a.t); if (i >= 0) C.length = i + 1; else if (!C.length) C.push(a.t); else { const P = S.path(C[C.length - 1], a.t); if (P && P.length < 9 && P.every(n => n < T)) for (const n of P.slice(1)) if (!C.includes(n)) C.push(n); } }
    const whole = C.length === 1; let L = whole ? W.stretch(C[0]) : C; if (whole && one && L.length > 1) { const now = W.along(L, C[0]); if (now) L = now.slice().reverse(); }      // a tap on a one-way road turns it round
    plans = [W.planChange(L, d.cls, { one: one ? 1 : -1, whole })]; note = L.length ? L.length + ' plots' : '';
  } else if (mode === 'grid') { const seen = new Set(), paid = new Set(); plans = W.gridPlan(q.x0, q.z0, g[0], g[1]).map(P => W.planRoad(P, d.cls, { seen, paid })); note = plans.length > 1 ? plans.length + ' streets' : ''; }
  else { const P = W.shape(q.raw, mode, fly ? d.lev : 0); plans = [fly ? W.planFly(P, d.lev, { cls: 2, one }) : W.planRoad(P, d.cls, { one })]; const f = plans[0]; note = fly && !f.err ? (f.clears ? 'Clears ' + f.clears + (f.clears > 1 ? ' junctions' : ' junction') : d.lev === 1 && P.P.some(t => W.road[t]) ? 'Clears no junction yet' : P.P.length + ' plots') + (f.loose ? f.loose > 1 ? ', but touches no road' : ', one end touches no road' : f.misses ? ', misses ' + f.misses : '') : P.P.length + ' plots'; }
  const err = (plans.find(p => p.err) || {}).err || '', cost = plans.reduce((s, p) => s + p.cost, 0), demo = [].concat(...plans.map(p => p.demo)), ok = !err && S.can(cost), c = ok ? fly ? d.lev === 2 ? COL.dug : COL.air : COL.ok : COL.bad; Object.assign(q, { plans, cost, err, demo });
  const ribs = plans.filter(p => !p.change).map(p => { const n = p.P.length - 1, lift = fly && d.lev === 1 && !p.err && n ? f => { const i = f * n; return U.smooth(p.i0, p.i0 + 2.4, i) * (1 - U.smooth(p.j0 - 2.4, p.j0, i)); } : null; return { L: p.L || W.gridLine(p.P), hw: fly ? W.DECKW + .04 : W.HALF[d.cls], c, a: .72, up: lift, dir: one, dash: fly && d.lev === 2 }; });
  const tiles = under(demo); if (plans[0].change) for (const t of plans[0].P) tiles.push([t, ...c, .62, 1]); else if (plans[0].P.length === 1) tiles.push([plans[0].P[0], ...c, .62, 1]); if (fly && d.lev === 2) tiles.push(...dug()); R.setTiles(tiles, ribs);
  UI.hint(err || note + (note ? ', ' : '') + U.money(cost) + (demo.length ? '. ' + demo.length + (demo.length > 1 ? ' buildings' : ' building') + ' must go' : '') + (S.can(cost) ? '' : '. Not enough money'), !ok);
};
const move = (x, y) => {
  const q = UI.dr, g = at(x, y); if (!q || !g) return; if (q.k === 'road' || q.k === 'fly') return drawRoad(q, g, UI.def(UI.tool)); const [tx, tz] = g, k = q.k, d = UI.def(UI.tool); if (q.lx === tx && q.lz === tz && k !== 'place') return; const px = q.lx === undefined ? tx : q.lx, pz = q.lz === undefined ? tz : q.lz; q.lx = tx; q.lz = tz;
  if (k === 'metro') {
    let line = W.line(q.x0, q.z0, tx, tz, true); q.plan = W.planMetro(line); const p = q.plan, c = p.err ? COL.bad : S.can(p.cost) ? COL.ok : COL.bad; R.setTiles(line.map(t => [t, ...c, .62, 1]).concat([].concat(...p.demo.map(b => { const L = []; for (let j = 0; j < W.bh[b]; j++) for (let i = 0; i < W.bw[b]; i++) L.push([(W.bz[b] + j) * N + W.bx[b] + i, ...COL.bad, .5]); return L; }))));
    UI.hint(p.err || line.length + ' plots, ' + U.money(p.cost) + (p.demo.length ? '. ' + p.demo.length + (p.demo.length > 1 ? ' buildings' : ' building') + ' must go' : '') + (S.can(p.cost) ? '' : '. Not enough money'), p.err || !S.can(p.cost));
  } else if (k === 'zone') {
    const L = [], x0 = Math.min(q.x0, tx), x1 = Math.max(q.x0, tx), z0 = Math.min(q.z0, tz), z1 = Math.max(q.z0, tz); q.list = []; let far = 0; for (let z = z0; z <= z1; z++) for (let i = x0; i <= x1; i++) { const t = z * N + i; if (!W.canZone(t) || W.zone[t] === d.z) continue; const near = W.roadNear(t, 2) >= 0; if (!near) far++; q.list.push(t); L.push([t, ...(near ? [[0, 0, 0], [.2, .85, .72], [1, .68, .12], [.86, .38, .22]][d.z] : [.6, .62, .66]), near ? .66 : .42]); } R.setTiles(L); q.cost = q.list.length * d.cost; UI.hint(q.list.length ? q.list.length + ' plots, ' + U.money(q.cost) + (far ? '. Grey ones are too far from a road' : '') : 'Nothing to zone here', !S.can(q.cost));
  } else if (k === 'bank' || k === 'brush' || k === 'clear') {
    const step = Math.max(Math.abs(tx - px), Math.abs(tz - pz), 1); for (let s = 0; s <= step; s++) { const cx = Math.round(px + (tx - px) * s / step), cz = Math.round(pz + (tz - pz) * s / step), r = k === 'bank' ? 2 : 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (W.inside(cx + i, cz + j)) { const t = (cz + j) * N + cx + i; if (k === 'bank' ? W.kind[t] === 2 && W.wall[t] !== d.v && !W.road[t] : k === 'brush' ? W.canZone(t) && !W.zone[t] && W.tree[t] < 3 : any(t)) q.set.add(t); } }
    const c = k === 'clear' ? COL.bad : COL.ok, L = [...q.set]; R.setTiles(L.map(t => [t, ...c, .58, 1])); q.cost = L.length * d.cost; UI.hint(L.length ? L.length + ' plots, ' + U.money(q.cost) : k === 'bank' ? 'Paint on the river edge' : 'Nothing here', !S.can(q.cost));
  } else if (k === 'tap') { const L = spots(); let b = -1, bd = 7; for (const t of L) { const e = Math.hypot(t % N + .5 - g[2], (t / N | 0) + .5 - g[3]); if (e < bd) { bd = e; b = t; } } q.t = bd < 1.9 ? b : -1; R.setTiles(L.map(t => t === q.t ? [t, ...COL.ok, .9] : [t, ...COL.sun, .62])); UI.hint(q.t >= 0 ? U.money(d.cost) + ', release to build' : L.length ? 'Tap a marked spot' : 'No spot in view', q.t < 0); }
  else { const f = W.fit(d.id, tx, tz); if (f.ok && !S.can(d.cost)) { f.ok = 0; f.poor = 1; f.why = 'Not enough money'; } q.f = f; R.setGhost({ k: d.k, f }); UI.hint(f.ok ? U.money(d.cost) + ', release to build' : f.why, !f.ok); }
};
const any = t => W.bid[t] ? !D.B[W.bt[W.bid[t] - 1]].fixed : W.lev[t] || W.road[t] || W.met[t] || W.zone[t] || W.wall[t] || W.tree[t];
const commit = () => {
  const q = UI.dr; UI.dr = null; if (!q) return; const k = q.k, d = UI.def(UI.tool); R.setTiles(null); R.setGhost(null); let done = 0;
  if (k === 'road' || k === 'fly') {
    const L = q.plans; if (!L) return after(); if (q.err) { if (G.Snd) G.Snd.no(); UI.toast('info', q.err); return after(); } if (!S.can(q.cost)) { broke(q.cost); return after(); }
    W.begin(); for (const b of q.demo) { S.logDel(b); S.gen[b]++; }
    for (const p of L) { if (k === 'fly') { W.buildFly(p); S.done.fly = (S.done.fly || 0) + (d.lev === 1 ? 1 : 0); S.done.dig = (S.done.dig || 0) + (d.lev === 2 ? 1 : 0); for (const t of p.P) { if (W.road[t]) S.logRoad(t, W.road[t]); if (W.lev[t]) S.logFly(t); } } else if (p.change) { W.applyChange(p); for (const t of p.P) S.logRoad(t, W.road[t]); } else { S.done.road += W.buildRoad(p, d.cls); for (const t of p.P) S.logRoad(t, W.road[t]); } }
    if (L.some(p => p.one > 0)) S.done.one = 1; S.pay(q.cost); W.commit(q.cost); if (G.Snd) G.Snd.road(); done = 1;
  }
  else if (k === 'metro') { const p = q.plan; if (!p || p.err || q.x0 === q.lx && q.z0 === q.lz && !W.road[p.P[0]] && p.P.length < 2 && k === 'metro') { if (p && p.err) { if (G.Snd) G.Snd.no(); UI.toast('info', p.err); } return after(); } if (!S.can(p.cost)) { broke(p.cost); return after(); } W.begin(); for (const b of p.demo) { S.logDel(b); S.gen[b]++; } W.buildMetro(p.P); for (const t of p.P) S.log.push(Math.min(255, S.t / 24 | 0), 210, t % N, t / N | 0, W.met[t], 0); S.pay(p.cost); W.commit(p.cost); if (G.Snd) G.Snd.road(); done = 1; }
  else if (k === 'zone') { if (q.list && q.list.length) { if (!S.can(q.cost)) { broke(q.cost); return after(); } W.begin(); for (const t of q.list) W.setZone(t, d.z); S.pay(q.cost); W.commit(q.cost); S.done[UI.tool] += q.list.filter(t => W.roadNear(t, 2) >= 0).length; if (G.Snd) G.Snd.place(); done = 1; } }
  else if (k === 'bank' || k === 'brush') { const L = [...q.set]; if (L.length) { if (!S.can(q.cost)) { broke(q.cost); return after(); } W.begin(); for (const t of L) if (k === 'bank') W.setTile('wall', t, d.v); else W.setTile('tree', t, W.tree[t] + 1); S.pay(q.cost); W.commit(q.cost); if (d.v === 2) S.done.ghat += L.length; W.rev.b++; if (G.Snd) G.Snd.place(); done = 1; } }
  else if (k === 'clear') { let n = 0; W.begin(); const top = new Set([...q.set].filter(t => W.lev[t] === 1 || W.ramp[t])); for (const t of q.set) { if (top.has(t)) { if (W.lev[t]) n += W.cutUp(t); continue; } const b = W.bid[t] - 1; if (b >= 0) { S.logDel(b); S.gen[b]++; } if (W.removeAt(t)) n++; } if (n) { const c = n * d.cost; S.pay(c); W.commit(c); W.reaccess(); if (G.Snd) G.Snd.clear(); done = 1; } else W.commit(0, false); }
  else if (k === 'tap') { if (q.t >= 0) { I.tapAt(UI.tool, q.t); done = 1; } }
  else if (q.f) { if (!q.f.ok) { if (q.f.poor) broke(d.cost); else { if (G.Snd) G.Snd.no(); UI.toast('info', q.f.why); } return after(); } W.begin(); const b = W.build(d.id, q.f); S.gen[b]++; S.logB(b); S.pay(d.cost); W.commit(d.cost); if (G.Snd) G.Snd.place(); done = 1; if (d.uniq || d.cost > 7e5) { buzz(); S.refresh(); return UI.pick(null); } }
  if (done) { buzz(); S.refresh(); } after();
};
const after = () => { UI.hint(); I.mark(); UI.hud(); if (UI.view) UI.paint(); };
const cancel = () => { if (UI.dr) { UI.dr = null; R.setTiles(null); R.setGhost(null); after(); } };
I.cancel = cancel;

/* ---------- Tapping the city ---------- */
const tap = (x, y) => {
  if (UI.onTitle || UI.lapsing) return; const a = A.pick(x, y);
  if (a && a.cow) { UI.toast('info', U.pick(['Gauri', 'Lakshmi', 'Moti', 'Rani', 'Kalua'], Math.floor(a.cow.x * 7)), 'She was here before the road. A gaushala would give her a home.'); return; }
  if (a) { if (a.lost) { S.found(); return; } if (a.pb >= 0 && W.bt[a.pb] === 1 && W.bo[a.pb] > a.pk) { UI.openP(a.pb, a.pk, a); return; } UI.toast('info', { truck: 'Goods lorry', bus: 'City bus', engine: 'Fire engine' }[a.kind] || 'On the road', a.to || ''); return; }
  const h = R.pick(x, y); if (!h) return UI.closeSheet(); if (h.n >= T) return UI.openRoad(h.n); if (h.b >= 0) return UI.openB(h.b); const t = h.t; if (W.ramp[t] && !W.road[t]) return UI.openRoad(t + T); if (W.road[t]) return UI.openRoad(t); if (W.kind[t]) return UI.river(); if (W.zone[t]) return UI.openLand(t); UI.closeSheet();
};

/* ---------- Pointer handling ---------- */
const pan = (x0, y0, x1, y1) => { const a = R.ground(x0, y0, .2), b = R.ground(x1, y1, .2); if (!a || !b) return; const l = cam.d * .5, dx = U.clamp(a[0] - b[0], -l, l), dz = U.clamp(a[1] - b[1], -l, l); cam.x = U.clamp(cam.x + dx, 1, N - 1); cam.z = U.clamp(cam.z + dz, 1, N - 1); I.vx = dx; I.vz = dz; };
const zoom = (k, x, y) => { const a = R.ground(x, y, .2), d = U.clamp(cam.d * k, 4.2, 150); if (a && !A.follow) { const f = 1 - d / cam.d; cam.x = U.clamp(cam.x + (a[0] - cam.x) * f, 1, N - 1); cam.z = U.clamp(cam.z + (a[1] - cam.z) * f, 1, N - 1); } cam.d = d; };
I.init = c => {
  cv = c; cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => {
    if (G.Snd) G.Snd.start(); if (UI.onTitle || UI.lapsing) return; try { cv.setPointerCapture(e.pointerId); } catch (x) { } P.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), m: 0 }); UI.flight = null; I.vx = I.vz = 0;
    if (P.size === 1) { if (UI.tool && e.button === 0 && !e.shiftKey && !I.keys[' ']) { mode = 'tool'; begin(e.clientX, e.clientY); } else mode = e.button === 2 || e.button === 1 || e.shiftKey ? 'orbit' : 'pan'; } else if (P.size === 2) { cancel(); mode = 'two'; two = null; }
  });
  cv.addEventListener('pointermove', e => {
    const p = P.get(e.pointerId); if (!p) { if (UI.tool && e.pointerType === 'mouse' && kindOf() === 'place' && !UI.dr) { const g = at(e.clientX, e.clientY), d = UI.def(UI.tool); if (g) R.setGhost({ k: d.k, f: W.fit(d.id, g[0], g[1]) }); } return; } const ox = p.x, oy = p.y; p.x = e.clientX; p.y = e.clientY; p.m = Math.max(p.m, Math.hypot(p.x - p.x0, p.y - p.y0));
    if (P.size === 1) { if (mode === 'tool') move(p.x, p.y); else if (mode === 'pan' && p.m > 6) { if (A.follow) UI.stopFollow(); pan(ox, oy, p.x, p.y); } else if (mode === 'orbit') { cam.yaw -= (p.x - ox) * .006; I.tilt = U.clamp(I.tilt + (p.y - oy) * .005, -.7, .8); } }
    else if (P.size === 2) { const [a, b] = [...P.values()], c = [(a.x + b.x) / 2, (a.y + b.y) / 2], l = Math.hypot(a.x - b.x, a.y - b.y) || 1, g = Math.atan2(b.y - a.y, b.x - a.x); if (two) { let dg = g - two.g; while (dg > Math.PI) dg -= 6.28319; while (dg < -Math.PI) dg += 6.28319; two.pin += Math.abs(l - two.l); two.rot += dg; two.dy += c[1] - two.c[1]; two.dx += Math.abs(c[0] - two.c[0]); zoom(two.l / l, c[0], c[1]); if (Math.abs(two.rot) > .09) cam.yaw += dg; const tilt = !UI.tool && Math.abs(two.dy) > 14 && two.pin < Math.abs(two.dy) * .7 && Math.abs(two.rot) < .2; if (tilt || two.tilting) { two.tilting = 1; I.tilt = U.clamp(I.tilt + (c[1] - two.c[1]) * .005, -.7, .8); } else if (!A.follow) pan(two.c[0], two.c[1], c[0], c[1]); two.c = c; two.l = l; two.g = g; } else two = { c, l, g, pin: 0, rot: 0, dy: 0, dx: 0 }; }
  });
  const up = e => {
    const p = P.get(e.pointerId); if (!p) return; P.delete(e.pointerId); if (e.type === 'pointercancel') { cancel(); mode = ''; return; }
    if (mode === 'tool') commit(); else if ((mode === 'pan' || mode === 'orbit') && p.m < 9 && performance.now() - p.t < 600) { if (!UI.tool) tap(e.clientX, e.clientY); } if (P.size === 1) { mode = 'pan'; const q = [...P.values()][0]; q.x0 = q.x; q.y0 = q.y; q.m = 20; if (UI.tool) mode = 'idle'; } else mode = ''; two = null; if (performance.now() - p.t < 80) I.vx = I.vz = 0; if (UI.tool) I.mark();
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); if (UI.onTitle || UI.lapsing) return; UI.flight = null; if (e.ctrlKey || Math.abs(e.deltaY) < 500) zoom(Math.pow(1.0016, U.clamp(e.deltaY, -160, 160)), e.clientX, e.clientY); if (UI.tool) I.mark(); }, { passive: false });
  addEventListener('keydown', e => {
    if (/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName)) return; I.keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = 1; if (UI.onTitle || UI.lapsing) return; const k = e.key;
    if (k === 'Escape') { if (UI.dr) cancel(); else if (UI.tool) UI.pick(null); else if (A.follow) UI.stopFollow(); else UI.closeSheet(); } else if (k === ' ') { if (document.activeElement && document.activeElement.tagName === 'BUTTON') return; e.preventDefault(); UI.run('pause'); } else if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'z') { e.preventDefault(); UI.undo(); } else if (k >= '1' && k <= '7') UI.cat(D.CATS[+k - 1].k); else if (k === '.') UI.run('speed'); else if (k.toLowerCase() === 'v') UI.layers();
  });
  addEventListener('keyup', e => { delete I.keys[e.key.length === 1 ? e.key.toLowerCase() : e.key]; }); addEventListener('blur', () => { I.keys = {}; });
};
/* Camera: keys, glide, edges while drawing, flights, following */
I.step = dt => {
  const K = I.keys, s = cam.d * .75 * dt, c = Math.cos(cam.yaw), n = Math.sin(cam.yaw); let fx = 0, fz = 0; if (K.w || K.ArrowUp) fz -= 1; if (K.s || K.ArrowDown) fz += 1; if (K.a || K.ArrowLeft) fx -= 1; if (K.d || K.ArrowRight) fx += 1; if (K.q) cam.yaw -= dt * 1.4; if (K.e) cam.yaw += dt * 1.4; if (K.r) I.tilt = Math.min(.8, I.tilt + dt); if (K.f) I.tilt = Math.max(-.7, I.tilt - dt); if (K['+'] || K['=']) cam.d = Math.max(4.2, cam.d * (1 - dt)); if (K['-']) cam.d = Math.min(150, cam.d * (1 + dt));
  if (UI.dr && P.size === 1 && kindOf() !== 'place') {        // scroll gently when a drag rests on the edge of the screen
    const p = [...P.values()][0], ex = p.x < 26 ? -1 : p.x > R.cw - 26 ? 1 : 0, ez = p.y < 72 ? -1 : p.y > R.ch - 88 ? 1 : 0; UI.dr.edge = ex || ez ? (UI.dr.edge || 0) + dt : 0;
    if (UI.dr.edge > .4) { fx += ex * .42; fz += ez * .42; move(p.x, p.y); }
  }
  if (fx || fz) { cam.x = U.clamp(cam.x + (fx * c + fz * n) * s, 1, N - 1); cam.z = U.clamp(cam.z + (fz * c - fx * n) * s, 1, N - 1); UI.flight = null; if (A.follow) UI.stopFollow(); }
  if (!P.size && (I.vx || I.vz)) { cam.x = U.clamp(cam.x + I.vx, 1, N - 1); cam.z = U.clamp(cam.z + I.vz, 1, N - 1); const k = Math.pow(.0025, dt); I.vx *= k; I.vz *= k; if (Math.hypot(I.vx, I.vz) < cam.d * .0004) I.vx = I.vz = 0; }
  const F = UI.flight; if (F) { F.t = Math.min(1, F.t + dt / .95); const e = F.t * F.t * (3 - 2 * F.t); cam.x = U.lerp(F.x0, F.x, e); cam.z = U.lerp(F.z0, F.z, e); cam.d = U.lerp(F.d0, F.d, e) + Math.sin(F.t * Math.PI) * Math.min(18, Math.hypot(F.x - F.x0, F.z - F.z0) * .2); if (F.yaw !== undefined) { let q = F.yaw - F.y0; while (q > Math.PI) q -= 6.28319; while (q < -Math.PI) q += 6.28319; cam.yaw = F.y0 + q * e; } if (F.t >= 1) UI.flight = null; }
  const o = A.pos(); if (o && !F) { const k = 1 - Math.pow(.02, dt); cam.x += (o[0] - cam.x) * k; cam.z += (o[1] - cam.z) * k; }
  cam.pitch = U.clamp(U.lerp(.52, .98, U.smooth(6, 95, cam.d)) + I.tilt, .2, 1.5);
};
})();
