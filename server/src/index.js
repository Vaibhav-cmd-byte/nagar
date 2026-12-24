// Nagar cloud saves: one Worker and one D1 database. A 12-letter save code opens the cities stored under it.
// Every request is a POST. The first line of the body is JSON, and a save follows it after a line break; answers look the same.
// Plain text from an allowed page needs no extra "preflight" request, so each save costs exactly one request.

const PAGES = new Set(['https://vaibhav-cmd-byte.github.io']);   // where the game is played from
const CODE = /^[BCDFGHJKLMNPQRSTVWXZ]{12}$/;                     // no vowels, so a code never spells a word
const SLOTS = new Set(['auto', '1', '2', '3']);
const BIGGEST = 1_500_000;      // characters in one save. A full map stays well under half of this.
const NEW_A_DAY = 60;           // new codes from one network in a day
const FULL = 450_000_000;       // bytes. The free database stops at 500 MB, so new codes stop a little earlier and old ones keep saving.

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin') || '', from = PAGES.has(origin) ? origin : '';
    const say = (o, status = 200, data) => new Response(JSON.stringify(o) + (data === undefined ? '' : '\n' + data), {
      status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', vary: 'Origin', ...(from && { 'access-control-allow-origin': from }) }
    });
    const what = new URL(req.url).pathname;
    if (what === '/' && req.method === 'GET') return say({ ok: true, name: 'nagar-saves' });
    if (req.method !== 'POST' || !['/v1/list', '/v1/load', '/v1/save', '/v1/drop'].includes(what)) return say({ err: 'not found' }, 404);
    if (!from) return say({ err: 'wrong page' }, 403);
    const ip = network(req.headers.get('cf-connecting-ip') || '');
    if (env.PACE && !(await env.PACE.limit({ key: ip })).success) return say({ err: 'slow down' }, 429);

    const text = await read(req, what === '/v1/save' ? BIGGEST + 1000 : 1000);
    if (text === null) return say({ err: 'too big' }, 413);
    const cut = text.indexOf('\n'), data = cut < 0 ? '' : text.slice(cut + 1);
    let m; try { m = JSON.parse(cut < 0 ? text : text.slice(0, cut)); } catch { m = null; }
    if (!m || typeof m !== 'object') return say({ err: 'bad request' }, 400);
    if (what === '/v1/list' && !m.c) return say({ ok: true, slots: {} });                        // only asking whether the server is there
    if (typeof m.c !== 'string' || !CODE.test(m.c)) return say({ err: 'bad code' }, 400);

    try {
      const id = await sha('nagar:' + m.c);
      if (what === '/v1/list') return say({ ok: true, ...(await list(env, id)) });
      if (what === '/v1/drop') return say(await drop(env, id));
      if (!SLOTS.has(m.slot)) return say({ err: 'bad slot' }, 400);
      if (what === '/v1/load') {
        const q = await env.DB.prepare('SELECT rev, at, data FROM city WHERE id = ? AND slot = ? AND gone = 0').bind(id, m.slot).first();
        return q ? say({ rev: q.rev, at: q.at }, 200, q.data) : say({ err: 'no city' }, 404);
      }
      const [o, status] = await save(env, id, m, data, ip);
      return say(o, status);
    } catch (e) {
      console.error(JSON.stringify({ what, error: String(e && e.message || e) }));             // never the code, never the city
      return say({ err: 'try later' }, 503);
    }
  }
};

/* ---------- The four things it can do ---------- */
const ROWS = 'SELECT slot, rev, at, gone, ck, sum FROM city WHERE id = ?';
/* What a phone may know about each slot without downloading it. The checksum lets it recognise its own save when an answer got lost. */
const card = all => Object.fromEntries(all.filter(q => !q.gone).map(q => [q.slot, { rev: q.rev, at: q.at, ck: q.ck, sum: JSON.parse(q.sum) }]));

async function list(env, id) {
  const { results } = await env.DB.prepare(ROWS).bind(id).all(), slots = card(results);
  return { slots, gone: results.length > 0 && !Object.keys(slots).length };
}

async function save(env, id, m, data, ip) {
  const bar = data.indexOf('|'), base = Number.isInteger(m.base) && m.base > 0 ? m.base : 0;
  if (m.n !== data.length || bar < 1 || bar > 8 || !data.startsWith('{"v":', bar + 1) || !data.endsWith('}')) return [{ err: 'not a city' }, 400];
  const ck = data.slice(0, bar), sum = JSON.stringify(summary(m.sum));
  const { results } = await env.DB.prepare(ROWS).bind(id).all();
  if (results.some(q => q.gone)) return [{ err: 'deleted' }, 410];                                // the player deleted the online copy, maybe from another phone
  const q = results.find(r => r.slot === m.slot);
  if (q && q.ck === ck) return [{ rev: q.rev, at: q.at }, 200];                                    // the same save again: its answer got lost on the way
  if (q && q.rev !== base) return clash(results, q);
  if (!results.length) { const no = await tooMany(env, ip); if (no) return no; }
  const at = Date.now();
  const done = await env.DB.prepare(`INSERT INTO city (id, slot, rev, at, gone, ck, sum, data) VALUES (?1, ?2, 1, ?3, 0, ?4, ?5, ?6)
    ON CONFLICT (id, slot) DO UPDATE SET rev = city.rev + 1, at = ?3, ck = ?4, sum = ?5, data = ?6 WHERE city.rev = ?7 AND city.gone = 0 RETURNING rev`)
    .bind(id, m.slot, at, ck, sum, data, base).all();
  if (done.results.length) return [{ rev: done.results[0].rev, at }, 200];
  const now = await env.DB.prepare(ROWS).bind(id).all();   // another phone got in between
  return clash(now.results, now.results.find(r => r.slot === m.slot));
}
/* 409: the online copy moved on since this phone last saw it. The game asks the player which one to keep. */
function clash(all, q) {
  if (!q || q.gone) return [{ err: 'deleted' }, 410];
  const slots = card(all); return [{ err: 'other phone', ...slots[q.slot], slots }, 409];
}

/* Empties the cities but remembers that the code was closed, so another phone does not quietly put them back */
async function drop(env, id) {
  const r = await env.DB.prepare(`UPDATE city SET gone = 1, rev = rev + 1, at = ?2, ck = '', sum = '{}', data = '' WHERE id = ?1 AND gone = 0`).bind(id, Date.now()).run();
  return { ok: true, dropped: r.meta.changes };
}

/* ---------- Helpers ---------- */
async function tooMany(env, ip) {
  const day = Math.floor(Date.now() / 864e5), who = (await sha(day + ':' + ip)).slice(0, 24);
  const [, r] = await env.DB.batch([
    env.DB.prepare('DELETE FROM fresh WHERE day < ?').bind(day),
    env.DB.prepare('INSERT INTO fresh (day, who, n) VALUES (?, ?, 1) ON CONFLICT (day, who) DO UPDATE SET n = n + 1 RETURNING n').bind(day, who)
  ]);
  if (r.meta && r.meta.size_after > FULL) return [{ err: 'full' }, 507];
  return r.results[0].n > NEW_A_DAY ? [{ err: 'too many new codes today' }, 429] : null;
}
function summary(s) {
  const o = s && typeof s === 'object' ? s : {}, int = (v, a, b) => Math.min(b, Math.max(a, Math.round(Number(v)) || 0));
  return { name: String(o.name || 'City').slice(0, 40), pop: int(o.pop, 0, 1e8), y: int(o.y, 2000, 9999), m: int(o.m, 0, 11) };
}
/* One home or one phone. A whole /64 block of IPv6 belongs to the same line. */
function network(ip) { return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip; }
async function sha(s) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}
/* The body as text, or null as soon as it grows past the limit */
async function read(req, most) {
  if (Number(req.headers.get('content-length')) > most * 3) return null;
  if (!req.body) return '';
  const r = req.body.getReader(), dec = new TextDecoder(); let out = '';
  for (;;) {
    const { done, value } = await r.read(); if (done) break;
    out += dec.decode(value, { stream: true }); if (out.length > most) { await r.cancel(); return null; }
  }
  return out + dec.decode();
}
