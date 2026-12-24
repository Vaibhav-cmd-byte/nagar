'use strict';
/* Nagar: cloud saves. The save on the phone always comes first. This keeps a copy of it online under a save code, so a city
   survives a cleared browser and opens on any phone. Without internet, or without the server, the game plays on as before.
   The server is in server/. It only answers the published game, so a copy on your own computer never touches real saves. */
(function () {
const G = globalThis.G, { U, D, S, UI, Store: St } = G, ls = St.ls, $ = id => document.getElementById(id);
if (!St.V || globalThis.claude) return;                                   // half-updated page, or shown inside Claude, where the server cannot be reached
const URLS = 'https://nagar-saves.vaibhavsinghthakur27.workers.dev/v1/', ABC = 'BCDFGHJKLMNPQRSTVWXZ';      // no vowels, so a code never spells a word
const EVERY = 180e3, FIRST = 120e3, KEEPALIVE = 6e4;                      // ms between backups, ms of play before a new code, and the most a closing page may send
const C = G.Cloud = { up: false, wait: null, typed: '', err: '' };

/* ---------- What this phone knows ----------
   c: the save code. on: 0 when the player turned it off. at: last backup. kept: the player copied the code. n: backups so far.
   s: for each slot [online revision we last agreed on, checksum of that save, checksums sent but not answered]. */
let held = null, t0 = 0, last = 0, hid = 0;
const me = () => { let o = held; if (!o) try { o = JSON.parse(ls.get('cloud') || 'null'); } catch (e) { } return Object.assign({ c: '', on: 1, at: 0, kept: 0, n: 0 }, o, { s: Object.assign({}, o && o.s) }); };
const keep = m => { held = ls.set('cloud', JSON.stringify(m)) ? null : m; };
const agree = (k, rev, sum) => { const m = me(); m.s[k] = [rev, sum, []]; keep(m); };
const ck = s => s ? s.slice(0, s.indexOf('|')) : '';
const rev = (m, k) => (m.s[k] || [0])[0], dirty = (m, k) => { const s = St.raw(k); return !!s && ck(s) !== (m.s[k] || [])[1]; };
const mine = (m, k, q) => q.ck === ck(St.raw(k)) || ((m.s[k] || [])[2] || []).includes(q.ck);      // our own save, whose answer got lost
const make = () => { let c = ''; while (c.length < 12) for (const v of crypto.getRandomValues(new Uint8Array(24))) if (v < 240 && c.length < 12) c += ABC[v % 20]; return c; };
const show = c => c.replace(/(.{4})(?=.)/g, '$1-');
const slotN = k => k === 'auto' ? 'the autosave' : 'Slot ' + k;
const say = p => p ? p.name + ', ' + U.num(p.pop) + ' people, ' + D.MONTHS[p.m] + ' ' + p.y : 'nothing';
const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 2 ? 'just now' : m < 60 ? m + ' minutes ago' : m < 120 ? 'an hour ago' : m < 1440 ? Math.round(m / 60) + ' hours ago' : m < 2880 ? 'yesterday' : Math.round(m / 1440) + ' days ago'; };

/* ---------- Talking to the server. Null means no answer at all. ---------- */
const call = async (what, meta, data, leaving) => {
  const body = JSON.stringify(meta) + '\n' + (data || ''), stop = new AbortController(), t = setTimeout(() => stop.abort(), 20000);
  try {
    const r = await fetch(URLS + what, { method: 'POST', body, headers: { 'content-type': 'text/plain' }, credentials: 'omit', cache: 'no-store', signal: stop.signal, keepalive: !!leaving && body.length < KEEPALIVE });
    const x = await r.text(), i = x.indexOf('\n'), o = JSON.parse(i < 0 ? x : x.slice(0, i)); o.status = r.status; o.data = i < 0 ? '' : x.slice(i + 1); C.up = true; return o;
  } catch (e) { return null; } finally { clearTimeout(t); }
};
const fetchCity = async (c, k) => { const r = await call('load', { c, slot: k }), o = r && r.status === 200 && St.check(r.data); if (!o) return null; r.newer = St.tooNew(o); return r; };

/* ---------- Phone to cloud ---------- */
const push = async (k, leaving) => {
  let m = me(); const s = St.raw(k), o = St.check(s); if (!m.on || !o || C.ask || !dirty(m, k)) return;
  if (!m.c) { if (!(o.sum.pop > 0) || !C.up && !await call('list', {})) return; m = me(); if (!m.c) { m.c = make(); keep(m); } }
  const code = m.c, base = rev(m, k); m.s[k] = [base, (m.s[k] || [])[1] || '', ((m.s[k] || [])[2] || []).concat(ck(s)).slice(-8)]; keep(m);
  const r = await call('save', { c: code, slot: k, base, n: s.length, sum: o.sum }, s, leaving); m = me(); if (m.c !== code) return;      // the code changed while this was on its way
  if (!r) { C.err = 'net'; return; }
  if (r.status === 200) { m.s[k] = [r.rev, ck(s), []]; m.at = Date.now(); m.n++; keep(m); C.err = ''; if (m.n === 1) UI.toast('good', 'Your city is backed up online', 'See your save code in Save and load.'); else nudge(); }
  else if (r.status === 409) { if (mine(m, k, r)) { agree(k, r.rev, r.ck); if (dirty(me(), k)) todo.add(k); } else clash(k, r); }
  else if (r.status === 410) closed();
  else C.err = r.status === 507 ? 'full' : 'later';
};
/* One upload at a time */
const todo = new Set(); let busy = false;
const go = async (k, leaving) => { todo.add(k); if (busy) return; busy = true; try { while (todo.size) { const x = [...todo][0]; todo.delete(x); await push(x, leaving); } } finally { busy = false; } if (UI.sheetKey === 'saves') UI.refresh(); };

/* Called after every save on the phone, when the page is left, and when it comes back */
St.after = k => { const now = Date.now(); if (k === 'auto' && (UI.onTitle || now - last < (me().c ? EVERY : FIRST))) return; last = now; go(k); };
C.begin = () => { last = t0 = Date.now(); };
C.leave = () => { hid = Date.now(); if (UI.onTitle || UI.lapsing || !me().c && hid - t0 < 6e4) return; last = hid; go('auto', true); };
C.quit = () => { last = Date.now(); if (me().c || last - t0 > 6e4) go('auto'); };
C.back = async () => {
  const m = me(); if (!m.c || !m.on || Date.now() - hid < 3e4) return; const r = await call('list', { c: m.c }); if (!r || r.status !== 200) return; if (r.gone) return closed(); if (UI.onTitle) return merge(r.slots);
  const q = r.slots.auto; if (!q || q.rev === rev(me(), 'auto')) return; if (mine(me(), 'auto', q)) agree('auto', q.rev, q.ck); else if (!busy) clash('auto', Object.assign({ slots: r.slots }, q));
};

/* ---------- Cloud to phone, on the title screen ---------- */
const merge = async slots => {
  let got = false;
  for (const k of St.SLOTS) {
    const q = slots[k], here = !!St.raw(k), m = me();
    if (q && q.rev !== rev(m, k) && here && mine(m, k, q)) agree(k, q.rev, q.ck);
    if (!q) { if (here) { delete m.s[k]; keep(m); go(k); } }
    else if (q.rev === rev(me(), k) && here) { if (dirty(me(), k)) go(k); }
    else if (!here || !dirty(m, k)) { const r = await fetchCity(m.c, k); if (!r || me().c !== m.c || k === 'auto' && !UI.onTitle) continue; if (r.newer) { G.newer(); continue; } St.write(k, r.data); agree(k, r.rev, ck(r.data)); got = true; }      // once play has begun, only the player may swap the city
    else clash(k, Object.assign({ slots }, q));
  }
  if (got && UI.onTitle) G.starts(); if (got && UI.sheetKey === 'saves') UI.refresh();
};
C.boot = async () => {
  const h = /[#&]city=([A-Za-z-]{12,16})/.exec(location.hash); if (h) { history.replaceState(null, '', location.pathname + location.search); return link(h[1]); }
  const m = me(), linked = m.c && m.on, look = call('list', linked ? { c: m.c } : {}).then(r => { if (r && r.status === 200 && linked) return r.gone ? closed() : merge(r.slots); });
  if (linked) { const w = C.wait = Promise.race([look, new Promise(r => setTimeout(r, 4000))]).catch(() => { }).then(() => { if (C.wait === w) C.wait = null; }); }      // Continue waits this long for a newer city
  return look;
};

/* ---------- Questions. The city stands still while one is open. ---------- */
let was = null;
const ask = (t, x, L) => { if (!UI.onTitle && was === null) { was = UI.paused; UI.paused = true; UI.hud(); } UI.ask(t, x, L); };
const answered = () => { $('card').hidden = true; if (was !== null) { UI.paused = was; was = null; UI.hud(); } };

/* The same slot was played on two phones. Nothing is thrown away without asking, and the other one is kept when a slot is free. */
const clash = (k, q) => {
  if (C.ask || !$('card').hidden || UI.lapsing) return;                     // busy: the next backup asks again
  noted(); if (k === 'auto' && !UI.onTitle) St.save('auto');                 // another phone has the code, so there is no need to ask for it to be kept
  const free = ['1', '2', '3'].find(n => n !== k && !St.raw(n) && !(q.slots || {})[n]) || ''; C.ask = { k, q, free };
  ask(k === 'auto' ? 'Two versions of your city' : 'Two versions of Slot ' + k, 'This phone has ' + say(St.peek(k)) + '. Another phone saved ' + say(q.sum) + ', ' + ago(q.at) + '. ' + (free ? 'The one you do not pick goes to Slot ' + free + '.' : 'The one you do not pick will be deleted.'), [['cloudpick:there', 'Open the other phone\u2019s', 'sun'], ['cloudpick:here', 'Keep this phone\u2019s', 'line']]);
};
const pick = async there => {
  const { k, q, free } = C.ask, c = me().c, old = St.raw(k); $('card').hidden = true; let r = null;
  if (there || free) { r = await fetchCity(c, k); if (!r || me().c !== c) { C.ask = null; answered(); return UI.toast('info', 'No internet right now', 'Nothing changed. You will be asked again.'); } }
  if (there && r.newer) { C.ask = null; answered(); return G.newer(); }
  if (there) { if (free && old) St.write(free, old); St.write(k, r.data); agree(k, r.rev, ck(r.data)); }
  else { if (free) St.write(free, r.data); agree(k, r ? r.rev : q.rev, ''); }
  C.ask = null; answered(); if (free) go(free); go(k);
  if (there && k === 'auto' && !UI.onTitle) G.load('auto'); else if (UI.onTitle) G.starts();
  UI.toast('good', there ? 'Opened the other phone\u2019s city' : 'Kept this phone\u2019s city', free ? 'The other one is in Slot ' + free + '.' : ''); if (UI.sheetKey === 'saves') UI.refresh();
};

/* ---------- Opening a city with a code ---------- */
const link = async t => {
  const c = String(t).toUpperCase().replace(/[^A-Z]/g, ''); if (c.length !== 12 || [...c].some(x => !ABC.includes(x))) return UI.toast('info', 'Check the save code', 'It has 12 letters and no vowels, like BCDF-GHJK-LMNP.');
  const r = await call('list', { c }); if (!r) return UI.toast('info', 'No internet right now', 'The save code needs it once. Try again in a moment.'); if (r.status !== 200) return UI.toast('info', 'The server is busy', 'Try again in a minute.');
  const list = r.slots, m = me(); if (!Object.keys(list).length) return UI.toast('info', r.gone ? 'That online copy was deleted' : 'No city under that code', r.gone ? 'It was deleted from one of your phones.' : 'Check every letter and try again.');
  if (!UI.onTitle) St.write('auto', St.pack());
  if (c === m.c && m.on) { UI.toast('good', 'This phone already uses that code'); if (UI.onTitle) await merge(list); return; }
  /* Cities on this phone that share a slot with the ones coming in move to a free slot */
  const hit = St.SLOTS.filter(k => list[k] && St.raw(k)), free = ['1', '2', '3'].filter(k => !list[k] && !St.raw(k)), plan = {}; hit.forEach((k, i) => { plan[k] = free[i] || ''; });
  const lost = hit.filter(k => !plan[k]), safe = lost.every(k => m.c && m.on && m.at && !dirty(m, k)); C.pend = { c, list, plan };
  ask('Open this city?', say((list.auto || Object.values(list)[0]).sum) + '.' + hit.filter(k => plan[k]).map(k => ' ' + (k === 'auto' ? 'The city on this phone' : 'Your ' + slotN(k)) + ' moves to Slot ' + plan[k] + '.').join('') + (lost.length ? ' It replaces ' + lost.map(slotN).join(' and ') + ' on this phone' + (safe ? ', which stays online under your old code ' + show(m.c) + '.' : ' for good.') : ''), [['cloudjoin', 'Open it', 'sun'], ['cloudx', 'Go back', 'line']]);
};
const join = async () => {
  const { c, list, plan } = C.pend, got = {}; answered();
  for (const k of St.SLOTS) if (list[k]) { got[k] = await fetchCity(c, k); if (!got[k]) return UI.toast('info', 'The city did not arrive', 'Nothing changed on this phone. Try again in a moment.'); }      // all of it first, then change this phone
  if (Object.values(got).some(r => r.newer)) return G.newer();
  for (const k in plan) if (plan[k]) St.write(plan[k], St.raw(k));
  const m = { c, on: 1, at: 0, kept: 1, n: 1, s: {} }; for (const k in got) { St.write(k, got[k].data); m.s[k] = [got[k].rev, ck(got[k].data), []]; m.at = Math.max(m.at, got[k].at); } keep(m); C.typed = ''; C.err = '';
  for (const k of St.SLOTS) if (dirty(m, k)) go(k);
  if (got.auto) G.load('auto'); else { if (UI.onTitle) G.starts(); UI.saves(); } UI.toast('good', 'Your city is here', 'This phone now uses the same save code.');
};

/* ---------- The code itself ---------- */
const closed = () => { keep({ on: 0 }); C.err = ''; UI.toast('info', 'The online copy was deleted', 'Another phone did that. Your cities are still on this one.'); if (UI.sheetKey === 'saves') UI.refresh(); };
const page = () => location.origin + location.pathname + '#city=' + me().c, noted = () => { const m = me(); m.kept = 1; keep(m); };
const copy = (t, ok) => (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { noted(); UI.toast('good', ok); }, () => UI.toast('info', 'Write this down', show(me().c)));
/* Without the code nobody can bring a city back, so ask once, when there is a city worth keeping, and again two days later */
const nudge = () => {
  const m = me(); if (m.kept || m.n < 3 || Date.now() - (m.asked || 0) < 1728e5 || UI.onTitle || document.hidden || S.pop < 100 || UI.tool || UI.lapsing || !$('card').hidden || !$('sheet').hidden || !$('photo').hidden) return; m.asked = Date.now(); keep(m);
  ask('Keep your save code', show(m.c) + ' opens this city on any phone, even if this browser forgets it.', [['cloudsend', 'Send it to myself', 'sun'], ['cloudcopy', 'Copy it', 'line'], ['cloudx', 'Later', 'line']]);
};

const act = (a, t, c = '') => '<button type="button" class="btn sm ' + c + '" data-act="' + a + '">' + t + '</button>';
C.view = () => {
  const m = me(); if (!C.up && !m.at) return ''; let h = '<h3>Cloud save</h3>';
  if (!m.on) h += '<p>Off. Your cities are only in this browser.</p><div class="acts">' + act('cloudon', 'Turn it on') + '</div>';
  else if (m.at) h += '<p>Your cities are backed up online. This code opens them on any phone. Keep it private: whoever has it can change your city.</p><div class="code">' + show(m.c) + '</div><p class="sub">Last backup ' + ago(m.at) + '.' + ({ net: ' No internet right now, it will try again by itself.', full: ' Online storage is full right now. The save on this phone is fine.', later: ' The server is busy, it will try again by itself.' }[C.err] || '') + '</p><div class="acts">' + act('cloudsend', 'Send it to myself') + act('cloudcopy', 'Copy code', 'line') + act('cloudoff', 'Delete online copy', 'line') + '</div>';
  else h += '<p>After a few minutes of play your city gets an online copy, and your save code shows here.</p>';
  return h + '<h3>Open a city with a save code</h3><div class="enter"><input id="cc" type="text" aria-label="Save code" placeholder="BCDF-GHJK-LMNP" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="go" maxlength="20" value="' + U.esc(C.typed) + '">' + act('cloudopen', 'Open') + '</div>';
};
C.run = (k, x) => {
  switch (k) {
    case 'cloudopen': return link(C.typed); case 'cloudjoin': return join(); case 'cloudpick': return C.ask && pick(x === 'there'); case 'cloudx': return answered();
    case 'cloudcopy': answered(); return copy(show(me().c), 'Save code copied');
    case 'cloudsend': { answered(); const t = 'My Nagar save code: ' + show(me().c); if (navigator.share) return navigator.share({ title: 'Nagar', text: t, url: page() }).then(noted, () => { }); return copy(t + '\n' + page(), 'Copied. Paste it in a message to yourself.'); }
    case 'cloudon': keep({ on: 1 }); t0 = 0; if (!UI.onTitle) St.write('auto', St.pack()); for (const q of St.SLOTS) if (St.raw(q)) go(q); return UI.refresh();
    case 'cloudoff': return ask('Delete the online copy?', 'Your cities stay on this phone. The code ' + show(me().c) + ' stops working on every phone.', [['clouddrop', 'Delete it', 'red'], ['cloudx', 'Keep it', 'line']]);
    case 'clouddrop': answered(); return call('drop', { c: me().c }).then(r => { if (!r || r.status !== 200) return UI.toast('info', 'No internet right now', 'Nothing was deleted. Try again in a moment.'); keep({ on: 0 }); C.err = ''; UI.toast('good', 'Online copy deleted'); UI.refresh(); });
  }
};
document.addEventListener('input', e => { if (e.target.id === 'cc') C.typed = e.target.value; });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'cc') { e.preventDefault(); e.target.blur(); link(C.typed); } });
})();
