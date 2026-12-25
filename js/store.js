'use strict';
/* Nagar: saves. Every slot keeps two copies with checksums, so a crash can never eat a city.
   A save also carries its own land and the names of its buildings and goals, so a game update cannot turn a park into a dairy.
   What an update may and may not change is in README.md, under "Changing the game without breaking cities". */
(function () {
const G = globalThis.G, { U, D, W, S, R } = G;
const K = 'nagar1.', St = G.Store = { SLOTS: ['auto', '1', '2', '3'], V: 2 };
/* When this copy of the game was published, in seconds. The publish step writes it into index.html; it is 0 on your own computer. */
St.built = typeof document === 'undefined' ? 0 : Number((document.querySelector('meta[name="built"]') || {}).content) || 0;

/* ---------- The browser's storage. Every call can fail: private tabs, blocked storage, or no space left. ---------- */
const ls = St.ls = {
  get: k => { try { return localStorage.getItem(K + k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(K + k, v); return true; } catch (e) { return false; } },
  del: k => { try { localStorage.removeItem(K + k); } catch (e) { } }
};
St.mem = {};                                    // cities the browser refused to keep. They still open until the page closes.

/* ---------- Making a save ---------- */
St.pack = () => {
  const c = R.cam, o = { v: St.V, at: Date.now(), b: St.built, map: W.map.seed || 0, land: W.map, K: D.B.map(b => b.k), W: W.save(), S: S.save(), cam: [c.x, c.z, c.d, c.yaw, c.pitch].map(v => +v.toFixed(3)), sum: { name: S.name, pop: S.pop, money: Math.round(S.money), y: S.year(), m: S.mon(), river: Math.round(S.river), mode: S.mode } };
  const s = JSON.stringify(o); return U.sum32(s) + '|' + s;
};
St.check = s => { if (!s) return null; const i = s.indexOf('|'); if (i < 1 || U.sum32(s.slice(i + 1)) !== s.slice(0, i)) return null; try { return JSON.parse(s.slice(i + 1)); } catch (e) { return null; } };

/* Always write over the older copy, never the good one, and only call it the current one when the browser really kept it. False means it did not. */
St.write = (slot, s) => {
  const n = ls.get(slot + '.n') === 'a' ? 'b' : 'a', k = slot + '.' + n;
  let ok = ls.set(k, s); if (!ok) { ls.del(k); ok = ls.set(k, s); }                    // full: give up the older copy and try once more
  if (ok && ls.get(k) === s) { ls.set(slot + '.n', n); delete St.mem[slot]; return true; }
  St.mem[slot] = s; return false;
};
/* Closing a page asks for a save twice. If nothing but the clock moved, the stored one stays, so it does not look like a newer city. */
const body = s => s && s.replace(/^\w+\|\{"v":\d+,"at":\d+/, '');
St.save = slot => { const s = St.pack(), ok = !St.mem[slot] && body(St.raw(slot)) === body(s) || St.write(slot, s); if (St.after) St.after(slot, ok); return ok; };

/* The good copies of a slot, newest first, as text */
St.copies = slot => { const n = ls.get(slot + '.n') || 'a'; return [St.mem[slot], ls.get(slot + '.' + n), ls.get(slot + '.' + (n === 'a' ? 'b' : 'a'))].filter(s => St.check(s)); };
St.raw = slot => St.copies(slot)[0] || null;
St.read = slot => St.check(St.raw(slot));
St.peek = slot => { const o = St.read(slot); return o ? Object.assign({ at: o.at }, o.sum) : null; };
St.wipe = slot => { delete St.mem[slot]; for (const k of ['a', 'b', 'n']) ls.del(slot + '.' + k); };

/* ---------- Opening a save, from any version of the game ---------- */
/* Version 1 saves only had numbers. These are the lists and the land as they were until 24 December 2026. Never change them. */
const V1 = {
  B: 'none home shop work bore tanki wworks sub solar thermal safai stp etp clinic hosp school college chowki thana fire gau depot park garden maidan mandir masjid gurudwara church chaat ghanta mill zoo stadium gol inst station'.split(' '),
  goals: 'road homes water power shops mills p100 follow p300 health school safai p800 signal ghat river45 p2000 rob mood p5000 metro dolphin p10000 net p25000 fly rule dig'.split(' '),
  rules: 'lorry car low night rain bins sun alarm green'.split(' '),
  land: { river: [[-60, -14], [-30, -4], [-8, 4], [14, 8], [34, 12], [54, 20], [74, 30], [92, 40], [106, 50], [118, 62], [132, 74], [152, 86], [190, 100]], half: 6.2, lake: { x: 44, z: 46, w: 5, h: 2.4 }, rail: [[[0, 82], [52, 82], [62, 72], [94, 72], [112, 90], [127, 90]], [[94, 72], [98, 68], [98, 62], [127, 33]]], road: [[[0, 36], [24, 36], [54, 66], [104, 66], [118, 80], [127, 80]]], station: [80, 67], forest: [32, 27, 6],
    loc: [['Civil Lines', 58, 37], ['Parade', 57, 47], ['Bada Chauraha', 65, 45], ['Phool Bagh', 77, 47], ['Birhana Road', 71, 54], ['Nayaganj', 78, 60], ['Kanpur Central', 85, 70], ['Cantt', 98, 56], ['Jajmau', 117, 74], ['Moti Jheel', 44, 46], ['Swaroop Nagar', 50, 41], ['Arya Nagar', 50, 53], ['Tilak Nagar', 41, 34], ['Nawabganj', 32, 27], ['Azad Nagar', 22, 20], ['Kakadeo', 32, 50], ['Sarvodaya Nagar', 38, 60], ['Fazalganj', 46, 71], ['Govind Nagar', 44, 88], ['Juhi', 60, 81], ['Kidwai Nagar', 74, 92], ['Naubasta', 62, 113], ['Barra', 32, 102], ['Panki', 10, 74], ['Kalyanpur', 9, 29], ['Armapur', 18, 56], ['Chakeri', 117, 110], ['Shyam Nagar', 95, 102], ['Harjinder Nagar', 98, 86], ['Lal Bangla', 111, 95], ['Shuklaganj', 104, 24], ['Gangaghat', 120, 42]] }
};
/* If a building's key changes in data.js, add it here: { oldkey: 'newkey' } */
const RENAMED = {};

/* A city can come from a stranger's code, so no text in it may turn into page code */
const clean = v => typeof v === 'string' ? v.replace(/[<>"`]/g, '') : Array.isArray(v) ? v.map(clean) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, q]) => [clean(k), clean(q)])) : v;
const landOf = o => {
  const L = clean(o.land) || (o.map ? W.randomMap(o.map) : V1.land), s = JSON.stringify(L);
  if (s === JSON.stringify(D.KANPUR)) return D.KANPUR;
  if (s.length > 9000 || !(L.half > 0) || ![L.river, L.rail, L.road, L.station, L.loc].every(Array.isArray) || L.river.length < 4) throw new Error('save has no land');
  return L;
};
/* Old number to today's number, by name. 0 means the game no longer has that building. */
const ids = o => (Array.isArray(o.K) ? o.K : V1.B).map(k => D.T[RENAMED[k] || k] || 0);
const swap = (text, at, step, to, top) => { const q = U.unb64(text); let gone = 0; for (let i = at; i < q.length; i += step) if (q[i] && q[i] < top) { q[i] = to[q[i]] || 0; if (!q[i]) gone++; } return [U.b64(q), gone]; };

/* True when a later version of the game saved this city and put something in it that this one does not know. An old app, or a page
   left open for days, must not open it: whatever it does not know would be lost, here and in the online copy. */
St.tooNew = o => {
  if (o.v > St.V) return true; if (!(o.b > St.built)) return false;
  const s = o.S, mine = S.save(), q = U.unb64(o.W.B), used = new Set(), lacks = (L, has) => (L || []).some(k => !has(k)); for (let i = 0; i < q.length; i += 14) used.add(o.K[q[i]]);
  return lacks([...used], k => D.T[RENAMED[k] || k]) || lacks(Object.keys(o.W.L), k => W[k]) || lacks(Object.keys(s), k => k in mine || S.KEEP.includes(k)) || lacks((s.loans || []).map(L => L.k), k => D.BANKS.some(b => b.k === k)) || lacks(s.goals, k => D.GOALS.some(g => g.k === k)) || (s.ruleK || []).some((k, i) => !D.RULES.some(r => r.k === k) && s.rules.some(r => r >> i & 1));
};
/* Puts a save into the running game, and returns how many of its buildings no longer exist. Throws when the save makes no sense. */
St.apply = o => {
  const land = landOf(o), to = ids(o), q = clean(o.S); let B = o.W.B, gone = 0;
  if (to.some((n, i) => n !== i)) { [B, gone] = swap(B, 0, 14, to, 256); if (q.log) q.log = swap(q.log, 1, 6, to, 200)[0]; }      // 200 and up in the log are roads and stations
  if (!Array.isArray(q.goals)) q.goals = V1.goals.slice(0, q.gi);
  if (!Array.isArray(q.ruleK)) q.ruleK = V1.rules;
  W.makeMap(land); W.load(Object.assign({}, o.W, { B })); S.restore(q); S.passes = 5; S.settle(2);
  if (q.river !== undefined) S.river = q.river; if (q.mood) S.mood = q.mood; S.notes = []; if (o.cam) [R.cam.x, R.cam.z, R.cam.d, R.cam.yaw, R.cam.pitch] = o.cam;
  return gone;
};

/* ---------- Settings ---------- */
const FIRST = { q: -1, music: .5, world: .6, day: 'auto', names: 1, fps: 60, seen: {} };
St.opt = (() => { try { return Object.assign({}, FIRST, JSON.parse(ls.get('opt') || '{}')); } catch (e) { return Object.assign({}, FIRST); } })();
St.keep = () => ls.set('opt', JSON.stringify(St.opt));
})();
