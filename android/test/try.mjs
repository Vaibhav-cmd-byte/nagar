// Plays the app on an Android emulator and writes what it saw into seen/. The workflow runs it for the try-android branch.
// By hand: build the debug APK, start an emulator, then: npm i --no-save ws && node android/test/try.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import WebSocket from 'ws';

const PKG = 'com.nagar.game', nap = ms => new Promise(r => setTimeout(r, ms)), L = []; let bad = 0; mkdirSync('seen', { recursive: true });
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1e8 }), sh = c => { try { return adb('shell', c); } catch (e) { return String(e.stdout || ''); } };
const note = s => { L.push(s); console.log(s); writeFileSync('seen/report.txt', L.join('\n') + '\n'); };
const ok = (name, v, x = '') => { if (!v) bad++; note((v ? 'ok     ' : 'WRONG  ') + name + (x === '' ? '' : '   ' + (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 1500))); };
const shot = n => { const f = 'seen/' + n; writeFileSync(f + '.png', execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8 })); try { execFileSync('convert', [f + '.png', '-quality', '82', f + '.jpg']); execFileSync('rm', [f + '.png']); } catch (e) { } };
const top = () => (/(?:topResumedActivity|mResumedActivity)[^\n]*/.exec(sh('dumpsys activity activities')) || [''])[0].trim();

/* The page inside the app, through the web view's own debugging port */
async function page() {
  for (let i = 0; i < 90; i++) {
    const m = [...sh('cat /proc/net/unix').matchAll(/webview_devtools_remote_(\d+)/g)].pop();
    if (m) try {
      adb('forward', 'tcp:9222', 'localabstract:webview_devtools_remote_' + m[1]); const t = (await (await fetch('http://127.0.0.1:9222/json')).json()).find(p => /nagar/.test(p.url));
      if (t) { const s = new WebSocket(t.webSocketDebuggerUrl), wait = new Map(); let n = 0; await new Promise((y, z) => { s.on('open', y); s.on('error', z); }); s.on('message', d => { const o = JSON.parse(d); if (wait.has(o.id)) { wait.get(o.id)(o); wait.delete(o.id); } }); s.on('error', () => { }); s.on('close', () => { for (const f of wait.values()) f({ closed: 1 }); });
        const send = (method, params) => new Promise(y => { wait.set(++n, y); s.send(JSON.stringify({ id: n, method, params })); setTimeout(() => { if (wait.has(n)) y({ late: 1 }); }, 90000); });
        const run = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.closed || r.late) throw new Error('the page went away during: ' + e.slice(0, 80)); if (r.result.exceptionDetails) throw new Error(e.slice(0, 80) + ' -> ' + (r.result.exceptionDetails.exception || {}).description); return r.result.result.value; };
        const until = async (e, sec = 60) => { for (let k = 0; k < sec * 2; k++) { if (await run('!!(' + e + ')')) return true; await nap(500); } return false; }; return { send, run, until, close: () => s.close() }; }
    } catch (e) { if (i > 80) note('       ' + e.message); }
    await nap(1000);
  }
  throw new Error('the game never appeared');
}
const start = async () => { sh('am start -W -n ' + PKG + '/.MainActivity'); const p = await page(); if (!await p.until("globalThis.G && G.UI && (G.err || document.querySelector('#starts .start'))", 180)) throw new Error('the title never came'); return p; };
const back = async () => { sh('input keyevent 4'); await nap(1500); };
const stop = async p => { p.close(); sh('am force-stop ' + PKG); await nap(1500); };
const wide = v => { sh('settings put system accelerometer_rotation 0'); sh('settings put system user_rotation ' + v); };

try {
  sh('settings put secure immersive_mode_confirmations confirmed'); sh('settings put global hide_error_dialogs 1'); sh('wm size 720x1560'); sh('wm density 320'); wide(0); sh('echo "_ --ignore-gpu-blocklist" > /data/local/tmp/webview-command-line'); note('Android ' + sh('getprop ro.build.version.release').trim() + ', web view ' + ((/versionName=(\S+)/.exec(sh('dumpsys package com.google.android.webview') + sh('dumpsys package com.android.webview')) || [])[1] || '?'));
  adb('install', '-r', 'android/app/build/outputs/apk/debug/app-debug.apk');

  let p = await start(); await p.run('G.Store.opt.q = 0; G.Store.keep(); G.applyOpt(); 0'); await nap(4000); shot('1-title');      // drawing on a processor is slow, so use the lowest quality
  ok('the game starts and can draw', !await p.run('G.err || 0'), await p.run("(() => { const g = document.createElement('canvas').getContext('webgl2'); if (!g) return 'no WebGL 2. ' + (G.err || ''); const d = g.getExtension('WEBGL_debug_renderer_info'); return [G.err || 'no error', g.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : g.RENDERER), g.getParameter(g.VERSION), 'uniforms ' + g.getParameter(g.MAX_FRAGMENT_UNIFORM_VECTORS) + '/' + g.getParameter(g.MAX_VERTEX_UNIFORM_VECTORS), 'varyings ' + g.getParameter(g.MAX_VARYING_VECTORS), 'textures ' + g.getParameter(g.MAX_TEXTURE_IMAGE_UNITS), 'samples ' + g.getParameter(g.MAX_SAMPLES)].join(' | '); })()")); ok('it runs under its web address', await p.run('location.href + isSecureContext') === 'https://vaibhav-cmd-byte.github.io/nagar/true', await p.run('location.href'));
  ok('the app part is on', await p.run('!!G.App && NagarApp.version() > 0'), 'version ' + await p.run('NagarApp.version()')); ok('it knows when it was made', await p.run('G.Store.built > 1.7e9')); ok('the save server answers the app', await p.until('G.Cloud && G.Cloud.up', 30));
  ok('the typefaces come from the app', await p.run("Promise.all(['600 20px Khand', '500 20px Hind'].map(f => document.fonts.load(f, 'A\\u0928'))).then(a => a.every(l => l.length > 0) && !performance.getEntriesByType('resource').some(e => /gstatic|googleapis/.test(e.name)))"));
  ok('the whole screen is used', await p.run('innerWidth >= 359 && innerHeight >= 779'), await p.run("innerWidth + ' x ' + innerHeight"));

  await p.run("document.querySelector('[data-act=\"start:old\"]').click()"); ok('a city opens', await p.until('!G.UI.onTitle', 120)); await nap(3000); await p.run("document.getElementById('card').hidden = true; G.S.money = 1234567; 0"); shot('2-play-a'); await nap(4000); shot('2-play-b'); await nap(6000); shot('2-play-c'); await p.run('G.freeze = true');
  await p.run('(() => { const r = Date.now.bind(Date); Date.now = () => r() + 130000; G.Store.save("auto"); })()'); ok('it gets an online copy and a save code', await p.until("JSON.parse(localStorage.getItem('nagar1.cloud') || '{}').at > 0", 40), await p.run("(JSON.parse(localStorage.getItem('nagar1.cloud') || '{}').c || '').length + ' letters'"));
  await p.run('G.UI.saves()'); await nap(2500); shot('3-saves');

  const box = await p.run("(() => { const e = document.getElementById('cc'); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()"), tall = await p.run('innerHeight'); sh('input tap ' + Math.round(box[0] * 2) + ' ' + Math.round(box[1] * 2)); await nap(4000); shot('4-keyboard');
  const typed = await p.run("(() => { const r = document.getElementById('cc').getBoundingClientRect(); return { box: Math.round(r.bottom), room: innerHeight, focus: document.activeElement.id }; })()"); const kb = /mInputShown=true/.test(sh('dumpsys input_method')); ok('the code box stays above the keyboard', typed.focus === 'cc' && typed.box > 0 && typed.box <= typed.room && (!kb || typed.room < tall - 80), { ...typed, tall, keyboard: kb });
  if (kb) await back(); await p.run('document.activeElement.blur()');

  ok('back closes the open sheet', await p.run("!document.getElementById('sheet').hidden") && (await back(), await p.run("document.getElementById('sheet').hidden")) && top().includes(PKG), top());
  await p.run("document.getElementById('card').hidden = true; G.UI.pick('sadak')"); await back(); ok('back puts the tool away', !await p.run('G.UI.tool') && top().includes(PKG));
  await p.run('G.freeze = true; G.S.money = 7654321; globalThis.mark = 5; 0'); await p.run("document.getElementById('card').hidden = true"); await back(); await nap(1500); ok('back with nothing open leaves the app', !top().includes(PKG), top()); ok('leaving saved the city', await p.run("Math.round(G.Store.read('auto').S.money)") === 7654321 && await p.run('document.hidden'), await p.run("G.Store.read('auto').S.money + ' ' + document.hidden"));
  sh('am start -W -n ' + PKG + '/.MainActivity'); await nap(2000); ok('coming back finds the same city', await p.run('mark') === 5 && !await p.run('document.hidden')); await p.run('G.freeze = false');

  wide(1); await nap(9000); shot('5-wide'); await p.run('G.freeze = true');
  await p.run("G.S.money = -87087; G.UI.hud(); G.UI.city(); 0"); await nap(1500); shot('8-minus'); ok('in minus the loan comes first, and in view', await p.run("/^\\s*Loan/.test(document.getElementById('shB').innerText) && document.getElementById('shB').scrollTop === 0")); await p.run("G.UI.bank(); G.UI.lend('sahkari'); 0"); await nap(1500); shot('9-loan');
  await p.run("document.getElementById('lendB').click()"); ok('a loan arrives', await p.run('G.S.loans.length === 1 && G.S.money > 0')); await p.run('G.S.loans = []; G.S.money = 7654321; 0'); ok('turning the phone keeps the city', await p.run('mark') === 5 && await p.run('innerWidth > innerHeight'), await p.run("innerWidth + ' x ' + innerHeight")); wide(0); await nap(4000);
  await p.run('G.UI.photo()'); await nap(1500); await p.run("G.UI.run('snap')"); await p.until("document.getElementById('shS') && !document.getElementById('shS').hidden", 40); await p.run("document.getElementById('shS').click()"); ok('a photo goes to the gallery', await p.until("/gallery/.test(document.getElementById('shM').textContent)", 20), sh('ls -la /sdcard/Pictures/Nagar').trim().split('\n').pop()); shot('6-photo'); await back(); await back(); ok('back closes the photo', await p.run("!document.getElementById('shot') && document.getElementById('photo').hidden"));
  await p.run("G.freeze = true; navigator.share({ text: 'My Nagar save code: TEST', url: 'https://example.com' })"); await nap(4000); ok('sharing opens the phone\u2019s own list', !top().includes(PKG) && /hooser|esolver/.test(top()), top()); shot('7-share'); await back(); await nap(1000);

  await stop(p); p = await start(); await p.until('!G.Cloud.wait', 20); ok('after closing the app, Continue is there', /Continue/.test(await p.run("document.getElementById('starts').innerText"))); await p.run("document.querySelector('[data-act=\"load:auto\"]').click()"); ok('and opens the same city', await p.until('!G.UI.onTitle', 90) && await p.run('Math.abs(G.S.money - 7654321) < 200000'), await p.run('G.S.money')); await p.run('G.freeze = true');
  const gone = () => p.run("fetch('https://nagar-saves.vaibhavsinghthakur27.workers.dev/', { cache: 'no-store', mode: 'no-cors' }).then(() => false, () => true)"); sh('cmd connectivity airplane-mode enable'); sh('svc wifi disable'); sh('svc data disable'); await stop(p); await nap(3000); p = await start(); await nap(2000); ok('without internet it starts', await p.run("!G.err") && await gone() && /Continue/.test(await p.run("document.getElementById('starts').innerText")), 'save server reached: ' + !await gone()); shot('8-offline'); await p.run("G.load('auto')"); ok('and plays', await p.until('!G.UI.onTitle', 90)); sh('cmd connectivity airplane-mode disable'); sh('svc wifi enable'); sh('svc data enable'); await nap(8000);

  ok('the online test copy is deleted again', await p.run("(async () => { const c = JSON.parse(localStorage.getItem('nagar1.cloud')).c; for (let i = 0; i < 10; i++) { try { const r = await fetch('https://nagar-saves.vaibhavsinghthakur27.workers.dev/v1/drop', { method: 'POST', body: JSON.stringify({ c }) + '\\n' }); return r.status === 200; } catch (e) { await new Promise(r => setTimeout(r, 3000)); } } return false; })()"));
  p.send('Page.crash'); await nap(6000); p = await page(); ok('when Android stops the game, it starts again', await p.until("globalThis.G && G.UI && document.querySelector('#starts .start')", 120)); 
  note('       slow moments (not crashes, this phone draws on a processor): ' + (sh('logcat -d').match(/ANR in com\.nagar\.game/g) || []).length); const crash = sh('logcat -d -b crash').split('\n').filter(l => l.includes(PKG)); ok('the app never crashed', !crash.length, crash.slice(0, 6).join(' | '));
} catch (e) { bad++; note('STOPPED ' + e.message); try { shot('0-stopped'); } catch (x) { } note(sh('logcat -d -t 400').split('\n').filter(l => /nagar|chromium|AndroidRuntime|WebView/i.test(l)).slice(-60).join('\n')); }
note(bad ? bad + ' wrong' : 'All good'); process.exit(bad ? 1 : 0);
