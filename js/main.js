'use strict';
/* Nagar: start-up and the loop that runs everything. */
(function () {
const G = globalThis.G, { U, D, W, S, X, R, A, UI, Store, Input } = G, $ = id => document.getElementById(id), RATE = [0, 2, 4.4, 9], WALK = [0, 1, 1.7, 2.5];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let touched = 0, last = 0, acc = 0, time = 0, tUi = 0, tSlow = 0, tSave = 0, drew = 0;

G.applyOpt = () => { const o = Store.opt, touch = matchMedia('(pointer:coarse)').matches; R.q = o.q >= 0 ? o.q : G.autoQ !== undefined ? G.autoQ : touch ? 1 : 2; if (G.Snd) { G.Snd.vol.music = o.music; G.Snd.vol.world = o.world; G.Snd.mix(); } A.max = [120, 210, 300][R.q]; };
G.hour = () => UI.shotH !== null && UI.shotH !== undefined ? UI.shotH : UI.lapsing ? UI.lapH || 9 : UI.onTitle ? G.tHour : Store.opt.day !== 'auto' ? +Store.opt.day : (S.t + acc * D.TICK) % 24;
G.render = () => { A.draw(time); R.frame(time, G.hour()); };

function loop(now) {
  requestAnimationFrame(loop); if (document.hidden || G.freeze) return; const want = Store.opt.fps === 30 ? 30 : 60; if (want === 30 && now - drew < 30) return; drew = now;
  const raw = (now - last) / 1000; last = now; const dt = Math.min(.1, raw); time += dt;
  if (UI.lapsing) UI.lapseStep(dt); else if (!UI.paused && !UI.onTitle) {
    acc += dt * RATE[UI.speed]; let n = 0; const t0 = performance.now(); while (acc >= 1 && n < 6) { S.tick(); acc -= 1; n++; if (performance.now() - t0 > 14) break; } if (acc > 2) acc = 0; S.work(R.q ? 2.2 : 1.6); time += 0;
  }
  if (!UI.lapsing) A.step(dt, UI.paused ? 0 : WALK[UI.speed]); if (UI.onTitle) { if (!calm) R.cam.yaw += dt * .035; G.tHour = 16.2 + 1.1 * Math.sin(time * .05); } else if (!UI.lapsing) Input.step(dt);
  R.overK = U.clamp((R.overK || 0) + (UI.view ? dt : -dt) * 5, 0, 1); R.zoneK = U.clamp((R.zoneK || 0) + (R.zoneT ? dt : -dt) * 5, 0, 1); R.wetness = U.clamp((R.wetness || 0) + (S.rain > .2 ? dt * .06 : -dt * .02), 0, .6);
  G.render(); UI.placeLabels(); if (G.Snd) G.Snd.update();
  tUi += dt; if (tUi > .3 && !UI.onTitle) { tUi = 0; UI.hud(); UI.notes(); UI.followBar(); if (UI.tool) Input.mark(); if (S.ev && !S.ev.shown) {
      /* A question waits its turn: not while building, not under a finger, and never decided before it was seen */
      S.ev.until = Math.max(S.ev.until, S.t + 12); if ($('card').hidden && !UI.tool && !UI.lapsing && $('photo').hidden && now - touched > ($('sheet').hidden ? 900 : 8000)) { S.ev.shown = 1; UI.card(); }
    } }
  tSlow += dt; if (tSlow > 1.1 && !UI.onTitle) { tSlow = 0; UI.refresh(); if (UI.view) { UI.paint(); UI.legend(UI.autoView && !UI.tool); } if (!$('shelf').hidden) refreshPrices(); }
  if (!UI.onTitle && !UI.paused) { tSave += dt; if (tSave > 45) { tSave = 0; if (!Store.save('auto')) noRoom(); } }
  G.adapt(raw, dt, want);
}
/* The browser refused to keep the city. Say so once, before hours of play are lost. */
let warned = false;
const noRoom = () => { if (warned || !$('card').hidden) return; warned = true; UI.ask('Your city is not being saved', 'This browser has no space left for it. Open Save and load to keep a copy of the city somewhere else.', [['saves', 'Open Save and load', 'sun'], ['cardx', 'Later', 'line']]); };
/* Keep it smooth: change resolution first, then quality. */
const pace = G.pace = { ft: 16, slow: 0, fast: 0, capped: false, probe: null };
G.adapt = (raw, dt, want) => {
  const p = pace; if (raw < .25) p.ft = p.ft * .95 + raw * 1000 * .05; const lim = want === 30 || p.capped ? 44 : 27;
  if (p.ft > lim) { p.slow += dt; p.fast = 0; } else if (p.ft < lim * .68) { p.fast += dt; p.slow = 0; } else p.slow = p.fast = 0;
  if (p.slow > 2.2) {
    p.slow = 0;
    /* If a smaller picture changed nothing and we sit at 30, the browser is holding us there (iPhone Low Power Mode). Put the picture back. */
    if (p.probe && p.ft > p.probe.ft * .92 && p.ft > 30.5 && p.ft < 36.5) { R.dpr = p.probe.dpr; p.capped = true; p.probe = null; return; }
    p.probe = { ft: p.ft, dpr: R.dpr };
    if (R.dpr > .62) R.dpr = Math.max(.6, R.dpr * .85); else if (Store.opt.q < 0 && R.q > 0) { G.autoQ = R.q - 1; R.dpr = .85; p.probe = null; G.applyOpt(); }
  }
  if (p.fast > 7 && R.dpr < 1) { p.fast = 0; R.dpr = Math.min(1, R.dpr * 1.1); }
};
const refreshPrices = () => { for (const e of document.querySelectorAll('#shelf .item:not(.lock)')) { const d = UI.def(e.dataset.act.slice(5)); if (d) e.classList.toggle('no', !S.can(d.cost)); } };

/* ---------- Title and starts ---------- */
G.title = () => {
  UI.onTitle = true; UI.pick(null); UI.closeSheet(); UI.stopFollow(); UI.setView(null); UI.paused = false; UI.speed = 1; $('hud').hidden = $('side').hidden = $('dock').hidden = true; $('toasts').innerHTML = ''; $('title').classList.remove('gone'); $('title').hidden = false;
  G.preset({ quick: 1 }); S.t = 8; S.mods = []; S.fog = S.rain = 0; S.level = -.25; A.reset(); R.newMap(); Object.assign(R.cam, { x: 71, z: 54, d: innerWidth < innerHeight ? 30 : 27, yaw: .55, pitch: .56 }); G.tHour = 16.4; S.river = 58; showStarts();
};
const st = (a, t, x, c, i) => '<button type="button" class="start ' + (c || '') + '" data-act="' + a + '"><b>' + t + '</b><span>' + x + '</span>' + (i ? UI.ic(i) : '') + '</button>';
const showStarts = G.starts = () => { const p = Store.peek('auto'); $('starts').innerHTML = (p ? st('load:auto', 'Continue', U.esc(p.name) + ', ' + U.num(p.pop) + ' people, ' + D.MONTHS[p.m] + ' ' + p.y, 'main', 'go') + st('start:fresh', 'Start with empty land', 'One railway station, one highway, the Ganga', '', 'go') : st('start:fresh', 'Start with empty land', 'One railway station, one highway, the Ganga', 'main', 'go')) + st('start:old', 'Fix Purana Kanpur', 'Take over 25,000 people, daily jams and a black river', '', 'go') + '<div class="pair">' + st('start:random', 'Random land', 'A new river and map') + st('start:free', 'Free build', 'No money limits') + '</div><div class="pair">' + st('saves', 'Load a city', p ? 'Slots and codes' : 'Have a save code?') + st('settings', 'Settings', 'Picture and sound') + '</div>'; };
G.start = k => { if (Store.peek('auto') && !G.sure) { G.sure = k; return UI.ask('Start a new city?', 'The autosave will be replaced. Cities in slots 1 to 3 stay safe.', [['start:' + k, 'Start new', 'sun'], ['cardx', 'Go back', 'line']]); } G.sure = null; $('card').hidden = true;
  G.begin(() => { const seed = Date.now() % 1e6 | 0; if (k === 'old') G.preset(); else { const m = k === 'random' ? W.randomMap(seed) : D.KANPUR; W.makeMap(m); S.reset({ mode: k === 'free' ? 'free' : 'fresh', name: k === 'random' ? 'Naya Nagar' : 'Kanpur', seed: seed || 1 }); S.refresh(); S.settle(1); } const c = W.map.station; Object.assign(R.cam, { x: k === 'old' ? 66 : c[0] - 2, z: k === 'old' ? 56 : c[1] - 2, d: k === 'old' ? 40 : 30, yaw: .62 }); }, k); };
/* Opens a slot. On the title screen it first gives the cloud a moment to bring in a newer city from another phone. */
G.load = slot => { const w = slot === 'auto' && UI.onTitle && G.Cloud && G.Cloud.wait; if (w) return w.then(() => { if (UI.onTitle && $('card').hidden) G.load(slot); }); return G.open(Store.copies(slot).map(Store.check)); };
/* The city comes from a later version of the game: a newer app, or the web page */
G.newer = () => { if (G.App) UI.ask('Update Nagar first', 'This city was saved by a newer version of the game. Install the update, then open the city.', [['update', 'Get the update', 'sun'], ['cardx', 'Later', 'line']]); else UI.toast('info', 'This city needs the newest Nagar', 'Close this page, open it again, then load the city.'); return false; };
/* Opens the first of these saves that works, and leaves the running city alone if none does */
G.open = L => {
  const back = UI.onTitle ? null : Store.pack();
  for (const o of L) {
    if (Store.tooNew(o)) return G.newer();
    let gone = 0; try { G.begin(() => { gone = Store.apply(o); }); } catch (e) { console.error(e); continue; }
    if (gone) UI.toast('info', gone === 1 ? 'One building is gone' : U.num(gone) + ' buildings are gone', 'This version of the game no longer has them. The land is free again.'); return true;
  }
  if (back) G.begin(() => Store.apply(Store.check(back))); else G.title(); UI.toast('bad', 'This city could not be opened', 'Its save is damaged.'); return false;
};
G.begin = (fn, k) => {
  if (G.Cloud) G.Cloud.begin(); UI.stopFollow(); UI.closeSheet(); UI.pick(null); S.fog = S.rain = 0; fn(); UI.onTitle = false; UI.lapsing = null; G.sure = null; A.reset(); R.newMap(); UI.labels(); Input.tilt = 0; Input.vx = Input.vz = 0; acc = 0; UI.speed = 1; UI.paused = false; $('title').classList.add('gone'); setTimeout(() => { if (!UI.onTitle) $('title').hidden = true; }, 520); $('hud').hidden = $('side').hidden = $('dock').hidden = false; $('card').hidden = true; UI.dock(); UI.hud(); if (G.Snd) { G.Snd.start(); G.Snd.goal(); }
  if (k === 'fresh' || k === 'free' || k === 'random') setTimeout(() => UI.toast('info', 'The land is yours', k === 'free' ? 'Everything is open and nothing costs money.' : 'Follow the blue goal at the top to begin.'), 700); if (k === 'old') setTimeout(() => UI.ask('Purana Kanpur', U.num(S.pop) + ' people live here. The river is black, services reach fewer than half of them, and the last commissioner left at night. You have ' + U.money(S.money) + '. Tap any home to hear why it is unhappy.', [['cardx', 'Take charge', 'sun']]), 500); Store.save('auto');
};

/* ---------- Boot ---------- */
const boot = data => {
  W.makeMap(D.KANPUR); S.reset({}); UI.init(); let ok = false; try { ok = R.init($('view')); } catch (e) { console.error(e); G.err = e.message; } if (!ok) { $('loading').textContent = 'This browser cannot draw the city. It needs WebGL 2, which recent versions of Chrome, Safari and Firefox have.'; return; }
  /* Safari zooms the whole page on a pinch unless told not to, and wakes audio only on touch end */
  for (const g of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(g, e => e.preventDefault(), { passive: false });
  document.addEventListener('touchend', () => { if (G.Snd && G.Snd.on) G.Snd.wake(); }, { passive: true });
  for (const t of ['pointerdown', 'pointerup']) document.addEventListener(t, () => { touched = performance.now(); }, { passive: true, capture: true });
  A.models(); A.reset(); G.applyOpt(); Input.init($('view'));
  const saved = data && data.s && Store.check(data.s); if (saved) { UI.labels && G.begin(() => Store.apply(saved)); } else { G.title(); if (G.Cloud) G.Cloud.boot(); }
  last = performance.now(); requestAnimationFrame(loop);
  const leave = G.leave = () => { if (!UI.onTitle && !UI.lapsing) Store.save('auto'); if (G.Cloud) G.Cloud.leave(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { leave(); if (G.Snd) G.Snd.sleep(); } else { last = performance.now(); if (G.Snd) G.Snd.wake(); if (G.Cloud) G.Cloud.back(); } }); addEventListener('pagehide', leave);
};
const hot = globalThis.claude && globalThis.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => UI.onTitle || UI.lapsing ? {} : { s: Store.pack() });
setTimeout(() => { if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {}); }, 30);
})();
