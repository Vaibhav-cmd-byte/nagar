// Checks every promise the server makes. Run with: npm test
import assert from 'node:assert/strict';
import { start } from './local.mjs';

const PORT = 8125, HOME = 'https://vaibhav-cmd-byte.github.io', A = 'BCDFGHJKLMNP', B = 'ZZXXWWVVTTSS';
const { env, stop } = await start(PORT);
const city = (n, extra = '') => { const s = '{"v":2,"n":' + n + ',"x":"' + extra + '"}'; return 'ck' + n + '|' + s; };
const sum = (pop = 100) => ({ name: 'Kanpur', pop, y: 2027, m: 3, money: 5 });
async function call(what, meta, data, { origin = HOME, ip, method = 'POST', raw } = {}) {
  const r = await fetch('http://localhost:' + PORT + '/v1/' + what, { method, headers: { ...(origin && { origin }), ...(ip && { 'x-test-ip': ip }), 'content-type': 'text/plain' }, body: method === 'GET' ? undefined : raw ?? JSON.stringify(meta) + (data === undefined ? '' : '\n' + data) });
  const t = await r.text(), i = t.indexOf('\n'); return { status: r.status, cors: r.headers.get('access-control-allow-origin'), ...JSON.parse(i < 0 ? t : t.slice(0, i)), data: i < 0 ? '' : t.slice(i + 1) };
}
const put = (c, slot, base, s, pop, o) => call('save', { c, slot, base, n: s.length, sum: sum(pop) }, s, o);
const tests = {
  async 'says hello, and only to the game'() {
    assert.equal((await call('list', {})).ok, true);
    assert.equal((await call('list', {}, undefined, { origin: 'https://evil.example' })).status, 403);
    assert.equal((await call('list', {}, undefined, { origin: 'https://evil.example' })).cors, null);
    assert.equal((await call('list', {}, undefined, { origin: '' })).status, 403);
    assert.equal((await call('list', {}, undefined, { method: 'GET' })).status, 404);
    assert.equal((await call('nothing', {})).status, 404);
  },
  async 'keeps a city and gives it back exactly'() {
    const s = city(1, 'हिन्दी ₹ “quotes” \\n'); let r = await put(A, 'auto', 0, s);
    assert.deepEqual([r.status, r.rev, r.cors], [200, 1, HOME]);
    r = await call('load', { c: A, slot: 'auto' }); assert.deepEqual([r.status, r.rev, r.data], [200, 1, s]);
    r = await call('list', { c: A }); assert.deepEqual(r.slots.auto.sum, { name: 'Kanpur', pop: 100, y: 2027, m: 3 }); assert.equal(r.slots.auto.rev, 1);
  },
  async 'counts up with every save'() { assert.equal((await put(A, 'auto', 1, city(2))).rev, 2); assert.equal((await put(A, 'auto', 2, city(3))).rev, 3); },
  async 'answers a repeated save without counting it twice'() { const r = await put(A, 'auto', 2, city(3)); assert.deepEqual([r.status, r.rev], [200, 3]); },
  async 'never lets an old phone overwrite a newer city'() {
    const r = await put(A, 'auto', 1, city(99), 5); assert.deepEqual([r.status, r.rev, r.ck, r.sum.pop, Object.keys(r.slots)], [409, 3, 'ck3', 100, ['auto']]);
    assert.equal((await call('load', { c: A, slot: 'auto' })).data, city(3));
  },
  async 'lets two phones race and keeps exactly one'() {
    const [x, y] = await Promise.all([put(A, 'auto', 3, city(41)), put(A, 'auto', 3, city(42))]);
    assert.deepEqual([x.status, y.status].sort(), [200, 409]); assert.equal((await call('list', { c: A })).slots.auto.rev, 4);
  },
  async 'keeps slots and codes apart'() {
    assert.equal((await put(A, '2', 0, city(5))).rev, 1); assert.equal((await put(B, 'auto', 0, city(6))).rev, 1);
    assert.deepEqual(Object.keys((await call('list', { c: A })).slots).sort(), ['2', 'auto']); assert.deepEqual(Object.keys((await call('list', { c: B })).slots), ['auto']);
    assert.equal((await call('load', { c: B, slot: '2' })).status, 404);
  },
  async 'finds nothing under a code nobody has'() { const r = await call('list', { c: 'BBBBBBBBBBBB' }); assert.deepEqual([r.slots, r.gone], [{}, false]); },
  async 'turns away things that are not a city'() {
    for (const [c, slot, s, n] of [['short', 'auto', city(7)], ['AEIOUAEIOUAE', 'auto', city(7)], [A, '9', city(7)], [A, 'auto', 'hello'], [A, 'auto', '|{"v":2}'], [A, 'auto', city(7), 3], [{}, 'auto', city(7)]])
      assert.equal((await call('save', { c, slot, base: 0, n: n ?? s.length, sum: sum() }, s)).status, 400, JSON.stringify([c, slot, s]));
    for (const raw of ['', 'nonsense', '[', '5', 'null']) assert.equal((await call('list', null, undefined, { raw })).status, 400, raw);
    assert.equal((await put(A, '3', 0, city(8, 'x'.repeat(1600000)))).status, 413);
  },
  async 'takes the biggest real city'() { const s = city(9, 'x'.repeat(700000)); assert.equal((await put(A, '3', 0, s)).status, 200); assert.equal((await call('load', { c: A, slot: '3' })).data, s); },
  async 'tidies up a strange summary'() {
    const s = city(10); await call('save', { c: B, slot: '1', base: 0, n: s.length, sum: { name: 'x'.repeat(500), pop: 'many', y: -4, m: 99, junk: 1 } }, s);
    assert.deepEqual((await call('list', { c: B })).slots['1'].sum, { name: 'x'.repeat(40), pop: 0, y: 2000, m: 11 });
  },
  async 'deletes everything under a code, and keeps it deleted'() {
    let r = await call('drop', { c: B }); assert.equal(r.dropped, 2); r = await call('list', { c: B }); assert.deepEqual([r.slots, r.gone], [{}, true]);
    assert.equal((await call('load', { c: B, slot: 'auto' })).status, 404); assert.equal((await put(B, 'auto', 1, city(11))).status, 410);
    assert.equal(env.DB.db.prepare("SELECT max(length(data)) n FROM city WHERE gone = 1").get().n, 0); assert.equal((await call('list', { c: A })).slots.auto.rev, 4);
  },
  async 'stores no code and no address'() { const all = JSON.stringify([env.DB.db.prepare('SELECT id, slot, sum FROM city').all(), env.DB.db.prepare('SELECT * FROM fresh').all()]); assert.ok(!all.includes(A) && !all.includes(B) && !all.includes('10.0.0.1')); },
  async 'stops one network from filling the database'() {
    const L = 'BCDFGHJKLMNPQRSTVWXZ', code = i => 'CCCCCCCCCC' + L[Math.floor(i / 20)] + L[i % 20]; let no = 0;
    for (let i = 0; i < 64; i++) if ((await put(code(i), 'auto', 0, city(1000 + i), 5, { ip: '2001:db8:1:2:' + i + '::1' })).status === 429) no++;
    assert.equal(no, 4); assert.equal((await put(code(0), 'auto', 1, city(2000), 5, { ip: '2001:db8:1:2:9::1' })).status, 200);
    assert.equal((await put('DDDDDDDDDDDD', 'auto', 0, city(1), 5, { ip: '2001:db8:1:3::1' })).status, 200);
  },
  async 'keeps old players saving when the database is nearly full'() {
    env.DB.fakeSize = 460e6; assert.equal((await put('FFFFFFFFFFFF', 'auto', 0, city(1), 5, { ip: '10.1.1.1' })).status, 507); assert.equal((await put(A, 'auto', 4, city(77))).rev, 5); env.DB.fakeSize = 0;
  },
  async 'says "try later" when the database is down'() { const real = env.DB.prepare; env.DB.prepare = () => { throw new Error('daily limit'); }; const e = console.error; console.error = () => { }; const r = await call('list', { c: A }); console.error = e; env.DB.prepare = real; assert.deepEqual([r.status, r.cors], [503, HOME]); }
};
let bad = 0;
for (const [name, f] of Object.entries(tests)) try { await f(); console.log('ok   ' + name); } catch (e) { bad++; console.log('FAIL ' + name + '\n     ' + String(e.message).split('\n').slice(0, 12).join('\n     ')); }
await stop(); console.log(bad ? bad + ' failed' : 'All ' + Object.keys(tests).length + ' passed'); process.exit(bad ? 1 : 0);
