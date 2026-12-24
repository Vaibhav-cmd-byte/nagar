// Runs the parts of the game that need no screen (land, people, saves) in Node, so saves can be tested without a browser.
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';

export function phone(room = 5e6) {                        // a pretend browser storage with a size limit, in characters
  const m = new Map(), size = () => [...m].reduce((a, [k, v]) => a + k.length + v.length, 0);
  return { room, m, size, getItem: k => m.has(k) ? m.get(k) : null, removeItem: k => { m.delete(k); }, setItem(k, v) { v = String(v); const old = m.has(k) ? k.length + m.get(k).length : 0; if (size() - old + k.length + v.length > this.room) throw new Error('QuotaExceededError'); m.set(k, v); } };
}
/* change: { data: text => text } pretends that a game update edited js/data.js */
export function game({ dir = new URL('../js/', import.meta.url), localStorage = phone(), change = {} } = {}) {
  const G = {}, box = vm.createContext({ G, localStorage, console, atob, btoa, performance });
  for (const f of ['util', 'data', 'world', 'roads', 'sim', 'store']) {
    if (f === 'roads' && !existsSync(new URL('roads.js', dir))) continue;                 // the very first version had none
    if (f === 'store') { G.R = { cam: { x: 64, z: 64, d: 30, yaw: .6, pitch: .8 } }; G.A = {}; }
    let t = readFileSync(new URL(f + '.js', dir), 'utf8'); if (change[f]) { const u = change[f](t); if (u === t) throw new Error('the pretend update changed nothing in ' + f + '.js'); t = u; } vm.runInContext(t, box, { filename: f + '.js' });
  }
  return G;
}
/* What a player would notice: every building by name and place, roads with their curves and levels, rules, money, goal */
export function look(G) {
  const { W, S, D } = G, B = []; let roads = 0, wet = 0;
  for (let b = 0; b < W.nb; b++) if (W.bt[b]) { const d = D.B[W.bt[b]]; B.push([d.k, W.bx[b], W.bz[b], W.bw[b], W.bh[b], W.bl[b], W.bo[b]].join(' ')); if (!d.fixed && W.kind[W.bz[b] * W.N + W.bx[b]] === 1) wet++; }
  for (let t = 0; t < W.T; t++) if (W.road[t]) roads++;
  const net = W.lev ? G.U.sum32([W.road, W.rm, W.no, W.sl, W.an, W.lev, W.ramp].map(a => a.join()).join('|')) : '', up = k => W.lev ? W.lev.reduce((a, v) => a + (v === k ? 1 : 0), 0) : 0;
  const rules = S.rules ? S.rules.map((r, l) => r ? W.locN[l] + ': ' + D.RULES.filter((q, i) => r >> i & 1).map(q => q.k).sort().join(' ') : '').filter(Boolean).sort().join(', ') : '';
  return { buildings: B.sort(), roads, net, flyover: up(1), tunnel: up(2), oneway: W.no ? W.no.reduce((a, v) => a + (v & 15 ? 1 : 0), 0) : 0, rules, fund: Object.entries(S.fund || {}).filter(e => e[1] !== 1).map(e => e.join(' ')).sort().join(', '), wet, zones: W.zone.reduce((a, v) => a + (v ? 1 : 0), 0), money: Math.round(S.money), t: +S.t.toFixed(3), name: S.name, goal: (S.goal() || {}).k || 'all done', place: W.addr(47 * W.N + 57), log: S.log.length, hist: S.hist.length };
}
