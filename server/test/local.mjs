// A small stand-in for Cloudflare: runs the real Worker code in Node 22.13 or later, with SQLite playing the part of D1.
// `node test/local.mjs 8124` serves it. api.mjs and the browser test import start().
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker from '../src/index.js';

export function fakeD1() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
  const size = () => db.prepare('PRAGMA page_count').get().page_count * db.prepare('PRAGMA page_size').get().page_size;
  const stmt = (sql, args = []) => {
    // D1 takes ?1, ?2 and plain ?. Node wants numbered ones by name.
    const run = () => {
      const p = db.prepare(sql), named = /\?\d/.test(sql), a = named ? [Object.fromEntries(args.map((v, i) => ['?' + (i + 1), v]).filter(([k]) => sql.includes(k)))] : args;
      if (/^\s*select|returning/i.test(sql)) return { results: p.all(...a).map(r => ({ ...r })), meta: { changes: 0, size_after: D1.fakeSize || size() } };
      const r = p.run(...a); return { results: [], meta: { changes: Number(r.changes), size_after: D1.fakeSize || size() } };
    };
    return { bind: (...v) => stmt(sql, v), all: async () => run(), run: async () => run(), first: async () => run().results[0] || null, now: run };
  };
  const D1 = { prepare: sql => stmt(sql), batch: async L => L.map(s => s.now()), db, fakeSize: 0 };
  return D1;
}

export function start(port, env = { DB: fakeD1() }) {
  const srv = http.createServer(async (q, r) => {
    const parts = []; for await (const c of q) parts.push(c);
    const has = q.method !== 'GET' && q.method !== 'HEAD';
    const res = await worker.fetch(new Request('http://localhost:' + port + q.url, { method: q.method, headers: { ...q.headers, 'cf-connecting-ip': q.headers['x-test-ip'] || '10.0.0.1' }, body: has ? Buffer.concat(parts) : undefined, duplex: has ? 'half' : undefined }), env);
    r.writeHead(res.status, Object.fromEntries(res.headers)); r.end(Buffer.from(await res.arrayBuffer()));
  });
  return new Promise(ok => srv.listen(port, () => ok({ srv, env, stop: () => new Promise(d => srv.close(d)) })));
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) { const p = +process.argv[2] || 8124; await start(p); console.log('Saves on http://localhost:' + p); }
