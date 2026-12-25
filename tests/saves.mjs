// Do players' old cities still open? This runs before every publish, and a "no" stops the publish.
// Two of the city files were saved by the very first public version of the game, the third by the one with flyovers. Never replace them.
// Run it yourself with: node tests/saves.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { game, look, phone } from './game.mjs';

const file = n => readFileSync(new URL(n, import.meta.url), 'utf8');
const CITIES = [
  ['a grown Kanpur', file('city-v1-kanpur.txt'), { count: 2326, digest: 'lqesj5', roads: 1559, net: 'mj7fpy', flyover: 0, tunnel: 0, oneway: 0, rules: '', fund: '', wet: 0, zones: 2532, money: 18522183, t: 177.4, name: 'Kanpur', goal: 'river45', place: 'Parade', log: 2694, hist: 7 }],
  ['a small city on random land', file('city-v1-random.txt'), { count: 38, digest: '97hxuc', roads: 176, net: '1ga31a8', flyover: 0, tunnel: 0, oneway: 0, rules: '', fund: '', wet: 0, zones: 29, money: 3999605, t: 152, name: 'Naya Nagar', goal: 'mills', place: 'Purana Ganj', log: 276, hist: 6 }],
  ['a Kanpur with flyovers and mohalla rules', file('city-v1-flyover.txt'), { count: 2272, digest: '15o8gu7', roads: 1643, net: 'vez3y8', flyover: 16, tunnel: 11, oneway: 24, rules: 'Bada Chauraha: rain, Birhana Road: green, Civil Lines: bins lorry, Parade: night, Phool Bagh: sun', fund: 'school 0.7, water 1.3', wet: 0, zones: 2557, money: 6156723, t: 38, name: 'Kanpur', goal: 'river45', place: 'Parade', log: 582, hist: 1 }]
];
const brief = (G, L = look(G)) => { const { buildings, ...r } = L; return { count: buildings.length, digest: G.U.sum32(buildings.join('|')), ...r }; };
const open = (G, s) => { const o = G.Store.check(s); assert.ok(o, 'the save itself is damaged'); return G.Store.apply(o); };

/* Updates that this game is likely to get one day */
const add = (t, before, line) => t.replace("add('" + before + "',", line + "\nadd('" + before + "',"), DAIRY = "add('dairy', { n: 'Dairy', cat: 'places', cost: 100000, up: 1000, jobs: 3, d: 'x' });";
const UPDATES = {
  'no change': {},
  'a new building in the middle of the list': { data: t => add(t, 'park', DAIRY) },
  'a new building at the start of the list': { data: t => add(t, 'bore', DAIRY) },
  'three new ones and a different order': { data: t => { const m = t.match(/add\('zoo'.*\n/)[0]; return add(add(t.replace(m, ''), 'bore', m.trim()), 'mandir', DAIRY); } },
  'a wider river on the Kanpur map': { data: t => t.replace('half: 6.2', 'half: 9') },
  'a new highway and a moved station': { data: t => t.replace('road: [[[0, 36], [24, 36]', 'road: [[[0, 50], [24, 50]').replace('station: [80, 67]', 'station: [84, 67]') },
  'new goals between the old ones': { data: t => t.replace("  { k: 'water', t:", "  { k: 'tree', t: 'Plant', why: '', g: 1, v: s => 0, r: 1 },\n  { k: 'water', t:") },
  'new mohalla rules between the old ones': { data: t => t.replace("  { k: 'car', n: 'Odd-even", "  { k: 'cycle', n: 'Cycle lanes', at: 1, d: 'x' },\n  { k: 'car', n: 'Odd-even") },
  'new prices': { data: t => t.replace(/cost: (\d+)/g, (_, n) => 'cost: ' + n * 2) }
};
const tests = {};
for (const [who, save, want] of CITIES) for (const [what, change] of Object.entries(UPDATES)) tests[who + ' after ' + what] = () => {
  const G = game({ change }); assert.equal(open(G, save), 0); assert.deepEqual(brief(G), want);
  const again = game({ change }), s = G.Store.pack(); open(again, s); const a = brief(again), b = brief(G); assert.deepEqual(a, b, 'saving it again changed something');
  const next = game({ change: UPDATES['a new building in the middle of the list'] }); open(next, s); assert.deepEqual(brief(next), a, 'the update after that broke it');
};
tests['a building that was taken out of the game leaves free land'] = () => {
  const G = game({ change: { data: t => t.replace(/add\('park'.*\n/, '').replace("'trees', 'park',", "'trees',") } }), was = look((() => { const g = game(); open(g, CITIES[0][1]); return g; })()).buildings.filter(b => b.startsWith('park '));
  assert.ok(was.length > 0); assert.equal(open(G, CITIES[0][1]), was.length); const B = look(G).buildings; assert.equal(B.length, CITIES[0][2].count - was.length); assert.ok(!B.some(b => /^(park|none|undefined)/.test(b)));
  for (const b of was) { const [, x, z] = b.split(' ').map(Number); assert.equal(G.W.bid[z * G.W.N + x], 0); }
};
tests['the timelapse shows the right buildings after an update'] = () => {
  const names = G => { const L = G.S.log, o = {}; for (let i = 0; i < L.length; i += 6) { const k = L[i + 1] > 199 ? 'road' : L[i + 1] ? G.D.B[L[i + 1]].k : 'gone'; o[k] = (o[k] || 0) + 1; } return o; };
  const a = game(), b = game({ change: UPDATES['a new building at the start of the list'] }); open(a, CITIES[1][1]); open(b, CITIES[1][1]); assert.ok(Object.keys(names(a)).length > 4); assert.deepEqual(names(b), names(a));
};
tests['a finished player gets goals that were added later'] = () => { const G = game(); open(G, CITIES[0][1]); G.S.gi = G.D.GOALS.length; const s = G.Store.pack(), H = game({ change: { data: t => t.replace("\n];\nD.RANKS", ",\n  { k: 'more', t: 'More', why: '', g: 1, v: () => 0, r: 1 }\n];\nD.RANKS") } }); open(H, s); assert.equal(H.S.goal().k, 'more'); };

/* ---------- The phone's storage ---------- */
const played = () => { const box = phone(), G = game({ localStorage: box }); open(G, CITIES[0][1]); return [G, box]; };
const money = G => Math.round(G.Store.read('auto').S.money);
tests['the newest save opens, and a damaged one falls back to the one before'] = () => {
  const [G, box] = played(); for (const m of [100, 200, 300]) { G.S.money = m; assert.equal(G.Store.save('auto'), true); assert.equal(money(G), m); }
  const k = 'nagar1.auto.' + box.getItem('nagar1.auto.n'); box.m.set(k, box.getItem(k).slice(0, 5000)); assert.equal(money(G), 200);
};
tests['a full phone says so, keeps the last good save, and recovers'] = () => {
  const [G, box] = played(); G.S.money = 100; G.Store.save('auto'); G.S.money = 200; G.Store.save('auto'); box.room = box.size() + 50;
  for (let i = 0; i < 60; i++) G.S.feed.push({ i, k: 'good', x: 'y'.repeat(2000), who: 'a', at: 'b', p: 5, t: 1, fix: null });
  for (const m of [300, 400, 500]) { G.S.money = m; assert.equal(G.Store.save('auto'), false); assert.equal(money(G), m, 'it still opens until the page closes'); }
  assert.equal(money(game({ localStorage: box })), 200, 'after closing the page the last good save is there');
  box.room = 5e6; G.S.money = 600; assert.equal(G.Store.save('auto'), true); assert.equal(money(game({ localStorage: box })), 600);
};
tests['an old app does not open a city with things it does not know'] = () => {
  const now = {}, dairy = { data: t => add(t, 'park', DAIRY) }, copy = (G, built) => { G.Store.built = built; return G; }, N = copy(game({ change: dairy }), 200), O = copy(game({ change: now }), 100), newer = s => O.Store.tooNew(O.Store.check(s)), L = copy(game({ change: now }), 300); O.S.reset({}); L.S.reset({});
  open(N, CITIES[2][1]); assert.equal(newer(N.Store.pack()), false, 'a new building in the list is fine while nobody built it');
  N.W.bt[N.W.bt.indexOf(N.D.T.park)] = N.D.T.dairy; const s = N.Store.pack(); assert.equal(newer(s), true); assert.equal(L.Store.tooNew(O.Store.check(s)), false, 'a later version that dropped the building still opens it');
  for (const f of [o => { o.W.L.canal = ''; }, o => { o.S.festival = 1; }, o => { o.S.goals.push('moon'); }, o => { o.S.ruleK.push('cycle'); o.S.rules[3] |= 1 << o.S.ruleK.length - 1; }, o => { o.v = 3; }]) { const M = copy(game(), 200); open(M, CITIES[2][1]); const o = M.Store.check(M.Store.pack()); assert.equal(O.Store.tooNew(o), false); f(o); assert.equal(O.Store.tooNew(o), true, String(f)); }
  for (const [, c] of CITIES) assert.equal(newer(c), false);
};
tests['a private tab that refuses storage still plays'] = () => { const no = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); }, removeItem() { throw new Error('no'); } }, G = game({ localStorage: no }); open(G, CITIES[1][1]); G.S.money = 42; assert.equal(G.Store.save('auto'), false); assert.equal(money(G), 42); };
tests['a trick city cannot put code on the page'] = () => {
  const G = game(), o = G.Store.check(CITIES[1][1]); o.S.name = '<img src=x onerror=alert(1)>'; o.S.feed = [{ i: 1, x: '"><script>', who: '`', at: 'a', p: '1" onclick="x', fix: 'a" onclick="x' }]; o.S.mods = [{ k: 'mood', v: 1, u: 1e9, l: '<b>' }]; G.Store.apply(o);
  assert.ok(!/[<>`]/.test(JSON.stringify([G.S.name, G.S.feed, G.S.mods]))); assert.ok(!G.S.feed[0].p.includes('"') && !G.S.feed[0].fix.includes('"'));
};
tests['nonsense is turned away'] = () => { const G = game(); for (const s of ['', 'x', '1|{}', CITIES[0][1].slice(0, 9000), CITIES[0][1].replace('4', '5')]) assert.equal(G.Store.check(s), null); const o = G.Store.check(CITIES[1][1]); assert.throws(() => G.Store.apply({ ...o, land: { river: 'x' } })); assert.throws(() => G.Store.apply({ ...o, W: { ...o.W, B: '' } })); };

/* ---------- The bank ---------- */
const months = (G, n, each = () => { }) => { for (let k = 0; k < n; k++) { const m = G.S.mon(); while (G.S.mon() === m) { G.S.ev = null; each(G.S); G.S.tick(); } } return G; };
const town = () => { const G = game(); open(G, CITIES[1][1]); return G; };
tests['a loan costs what the bank said and ends on time'] = () => {
  const G = town(), twin = town(), L = G.S.borrow('sahkari', 100000, 1), e = L.e; twin.S.prepay(twin.S.borrow('sahkari', 100000, 1), 1e9);      // the twin gives it back the same minute, so both only paid the fee
  assert.equal(G.S.togo(L), 12); assert.ok(Math.abs(G.S.book.flow - G.S.book.net - e) < 1, 'the total at the top shows the EMI, but it must not also leak out by the hour');
  months(G, 11); assert.equal(G.S.togo(G.S.loans[0]), 1); months(G, 1); assert.equal(G.S.loans.length, 0); assert.equal(G.S.credit.done, 1);
  const cost = months(twin, 12).S.money - G.S.money; assert.ok(Math.abs(cost - (e * 12 - 100000)) < 13, 'it cost ' + cost);
};
tests['the bank keeps to the offer it showed, and the rating does not flicker'] = () => {
  const G = town(), { S, D } = G, B = D.BANKS[0], o = S.offer(B, 2); S.credit.done = 9; assert.ok(S.offer(B, 2).rate < o.rate); const L = S.borrow('sahkari', 100000, 2, o); assert.equal(L.r, o.r); assert.equal(L.e, Math.ceil(S.emi(100000, o.r, 24)));
  const H = town(), inc = 1e6, line = D.GRADES[3][1]; H.S.pop = 5000; let seen = ''; for (let k = 0; k < 40; k++) { const rest = H.S.rating().L.filter(q => !/before EMIs/.test(q.t)).reduce((a, q) => a + q.v, 40), net = (line - rest + (k % 2 ? .8 : -.8)) / 40 * inc; H.S.book = { inc, net, exp: inc - net, loan: 0 }; const R = H.S.rating(); assert.equal(R.sum > line, k % 2 === 1, 'the points have to cross the line every time'); if (k > 2 && R.g !== seen) assert.fail('flips between ' + seen + ' and ' + R.g); seen = R.g; }
};
tests['paying early costs only what is owed'] = () => {
  const G = town(), { S } = G, m = S.money, L = S.borrow('sahkari', 150000, 3); assert.equal(S.prepay(L, 50000), 50000); assert.ok(S.togo(L) < 25, 'the EMI stays, so it ends sooner'); assert.equal(S.prepay(L, 1e9), 100000); assert.equal(S.loans.length, 0); assert.equal(Math.round(m - S.money), 1500); assert.equal(S.credit.done, 0, 'a loan of one day is no reason to trust anybody');
};
tests['three bounced EMIs bring a notice, and six paid ones end it'] = () => {
  const G = town(), { S, D } = G, broke = s => { s.money = -50000; }; S.borrow('sahkari', 100000, 3); const owed = S.owed(); months(G, 2, broke); assert.equal(S.loans[0].x, 2); assert.equal(S.loans[0].f, 0); months(G, 1, broke);
  assert.equal(S.loans[0].f, 6); assert.ok(S.owed() > owed); assert.equal(S.rating().g, 'D'); for (const b of D.BANKS) assert.equal(S.offer(b, b.yrs[0]).max, 0); assert.equal(S.borrow('sahkari', 100000, 3), null);
  S.money = 0; S.book.flow = 0; const L = S.loans[0], p = L.p; months(G, 1); assert.ok(L.p < p, 'the bank takes it from an empty treasury'); months(G, 5, broke); assert.equal(L.f, 0); assert.equal(L.x, 0);
  const e = L.e; S.ease(L); assert.ok(L.e < e); assert.equal(L.s, 1); assert.equal(S.credit.cut.length, 1);
};
tests['a bond gives the whole sum back on the last day, or becomes a loan'] = () => {
  const bond = () => { const G = town(); G.S.loans.push({ k: 'bond', a: 5e6, p: 5e6, r: .006, e: 30000, n: 3, y: 0, x: 0, f: 0, s: 0 }); G.S.money = 2e7; return G; }, A = bond(), Z = bond(), T = town(); T.S.money = 2e7;
  months(A, 3); assert.equal(A.S.loans.length, 0); assert.ok(Math.abs(months(T, 3).S.money - A.S.money - 5e6 - 90000) < 5); months(Z, 2); Z.S.money = 1e6; months(Z, 1); assert.equal(Z.S.loans[0].k, 'vikas'); assert.equal(Z.S.togo(Z.S.loans[0]), 36); assert.ok(Z.S.money > 0);
};
tests['a loan from before the banks keeps its terms'] = () => {
  const G = town(), o = G.Store.check(CITIES[1][1]), twin = town(); o.S.loan = 1e6; G.Store.apply(o); assert.equal(G.S.loan, 1e6); assert.equal(G.S.loans.length, 0); assert.ok(Math.abs(twin.S.book.flow - G.S.book.flow - 8000) < 1); months(G, 2); assert.equal(G.S.loan, 1e6);
};
tests['loans are saved, and a city without any saves as it did before'] = () => {
  const G = town(); assert.ok(!('loans' in G.S.save()) && !('credit' in G.S.save())); G.S.borrow('sahkari', 100000, 2); months(G, 1); const s = G.Store.pack(), H = town(); open(H, s); assert.equal(JSON.stringify([H.S.loans, H.S.credit]), JSON.stringify([G.S.loans, G.S.credit])); assert.equal(H.S.togo(H.S.loans[0]), 23);
  const N = town(); N.Store.built = 100; const o = N.Store.check(s); o.b = 200; assert.equal(N.Store.tooNew(o), false, 'a newer game with the same banks'); o.S.loans[0].k = 'moonbank'; assert.equal(N.Store.tooNew(o), true, 'a bank this version does not know');
};
tests['a trick city cannot have a trick loan'] = () => {
  const G = town(), o = G.Store.check(CITIES[1][1]); o.S.loans = [{ k: '"><script>', a: 'x', p: 5000, r: 'y', e: 900, n: 1e9 }, { k: 'sahkari', p: -5, e: 1 }, null, 7]; o.S.credit = { miss: ['<b>', 1e99], done: '<i>' }; G.Store.apply(o);
  assert.equal(G.S.loans.length, 1); assert.equal(G.S.loans[0].k, 'sahkari'); for (const L of G.S.loans) for (const [k, v] of Object.entries(L)) assert.ok(k === 'k' || Number.isFinite(v), k); assert.ok(G.S.credit.miss.every(Number.isFinite) && Number.isFinite(G.S.credit.done)); G.S.rating(); months(G, 1);
};
tests['banks lend more to a better city, and never to nobody'] = () => {
  const most = G => Math.max(...G.D.BANKS.flatMap(b => b.yrs.map(y => G.S.offer(b, y).max))), small = town(), big = game(), none = game(); open(big, CITIES[0][1]); none.S.reset({}); assert.ok(most(small) >= 100000); assert.ok(most(big) > most(small) * 20); assert.equal(most(none), 0);
  for (const G of [small, big]) for (const b of G.D.BANKS) for (const y of b.yrs) { const o = G.S.offer(b, y); assert.ok(o.max % b.step === 0 && (o.max === 0) === !!o.why && o.max <= b.max); }
};

let bad = 0;
for (const [name, f] of Object.entries(tests)) try { f(); console.log('ok   ' + name); } catch (e) { bad++; console.log('FAIL ' + name + '\n     ' + String(e.message).split('\n').slice(0, 25).join('\n     ')); }
console.log(bad ? '\n' + bad + ' failed. Publishing now would break cities that people are playing. See "Changing the game without breaking cities" in README.md.' : '\nAll ' + Object.keys(tests).length + ' passed. Old cities are safe.'); process.exit(bad ? 1 : 0);
