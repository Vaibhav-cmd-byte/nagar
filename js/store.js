'use strict';
/* Nagar: saves. Every slot keeps two copies with checksums, so a crash can never eat a city. */
(function () {
const G = globalThis.G, { U, D, W, S, R, A } = G;
const K = 'nagar1.', St = G.Store = { SLOTS: ['auto', '1', '2', '3'] };
const ls = { get: k => { try { return localStorage.getItem(K + k); } catch (e) { return St.mem[k] || null; } }, set: (k, v) => { try { localStorage.setItem(K + k, v); return true; } catch (e) { St.mem[k] = v; return false; } }, del: k => { try { localStorage.removeItem(K + k); } catch (e) { } delete St.mem[k]; } };
St.mem = {}; St.ls = ls;
St.pack = () => { const c = R.cam, o = { v: 1, at: Date.now(), map: W.map === D.KANPUR ? 0 : W.map.seed, W: W.save(), S: S.save(), cam: [c.x, c.z, c.d, c.yaw, c.pitch].map(v => +v.toFixed(3)), sum: { name: S.name, pop: S.pop, money: Math.round(S.money), y: S.year(), m: S.mon(), river: Math.round(S.river), mode: S.mode } }; const s = JSON.stringify(o); return U.sum32(s) + '|' + s; };
St.check = s => { if (!s) return null; const i = s.indexOf('|'); if (i < 1 || U.sum32(s.slice(i + 1)) !== s.slice(0, i)) return null; try { return JSON.parse(s.slice(i + 1)); } catch (e) { return null; } };
St.save = slot => { const s = St.pack(), n = ls.get(slot + '.n') === 'a' ? 'b' : 'a', ok = ls.set(slot + '.' + n, s); if (St.check(ls.get(slot + '.' + n))) { ls.set(slot + '.n', n); return ok; } return false; };
St.read = slot => { const n = ls.get(slot + '.n') || 'a', a = St.check(ls.get(slot + '.' + n)), b = St.check(ls.get(slot + '.' + (n === 'a' ? 'b' : 'a'))); return a || b; };
St.peek = slot => { const o = St.read(slot); return o ? Object.assign({ at: o.at }, o.sum) : null; };
St.wipe = slot => { for (const k of ['a', 'b', 'n']) ls.del(slot + '.' + k); };
St.apply = o => { W.makeMap(o.map === 0 ? D.KANPUR : W.randomMap(o.map)); W.load(o.W); S.restore(o.S); S.passes = 5; S.settle(2); if (o.S.river !== undefined) S.river = o.S.river; if (o.S.mood) S.mood = o.S.mood; S.notes = []; if (o.cam) [R.cam.x, R.cam.z, R.cam.d, R.cam.yaw, R.cam.pitch] = o.cam; };
/* Settings */
St.opt = (() => { try { return Object.assign({ q: -1, music: .5, world: .6, day: 'auto', names: 1, fps: 60, seen: {} }, JSON.parse(ls.get('opt') || '{}')); } catch (e) { return { q: -1, music: .5, world: .6, day: 'auto', names: 1, fps: 60, seen: {} }; } })();
St.keep = () => ls.set('opt', JSON.stringify(St.opt));
})();
