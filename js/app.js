'use strict';
/* Nagar: what the Android app adds. The app is this same game packed into an APK (see android/), so it opens without internet.
   In a browser this file does nothing. */
(function () {
const Phone = globalThis.NagarApp; if (!Phone) return;
const G = globalThis.G, { UI, Store } = G, $ = id => document.getElementById(id), up = id => $(id) && !$(id).hidden;
const REPO = 'Vaibhav-cmd-byte/nagar', App = G.App = {};

/* Have every typeface ready before the first city opens, the rupee sign and Hindi letters too */
if (document.fonts) for (const f of ['600 20px Khand', '700 20px Khand', '400 16px Hind', '500 16px Hind', '600 16px Hind']) document.fonts.load(f, 'A\u20b9\u0928').catch(() => { });

/* The phone's own share sheet and gallery. A page inside an app does not get these by itself. */
navigator.share = d => { Phone.share([d.text, d.url].filter(Boolean).join('\n')); return Promise.resolve(); };
App.photo = blob => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(Phone.photo('nagar-' + Date.now() + '.jpg', r.result.slice(r.result.indexOf(',') + 1))); r.onerror = () => ok(false); r.readAsDataURL(blob); });

/* The back button closes one open thing at a time. False means nothing was open, and the app steps into the background. */
App.back = () => {
  if ($('shot')) $('shC').click(); else if (up('photo')) UI.photoEnd(); else if (UI.lapsing) UI.lapsing.end();
  else if (up('card')) { const b = document.querySelector('#card [data-act="cardx"], #card [data-act="cloudx"]'); if (b) b.click(); }      // some questions need an answer
  else if (UI.tool) UI.pick(null); else if (up('sheet')) UI.closeSheet(); else if (G.A.follow) UI.stopFollow(); else if (UI.view) UI.setView(null); else return false;
  return true;
};

/* A new version is offered once, on the title screen */
App.update = () => { location.href = 'https://github.com/' + REPO + '/releases/latest/download/Nagar.apk'; };
fetch('https://api.github.com/repos/' + REPO + '/releases/latest').then(r => r.json()).then(o => {
  const n = Number((/(\d+)$/.exec(o.tag_name || '') || [])[1]) || 0; if (n <= Phone.version() || Store.opt.upd === n || !UI.onTitle || up('card')) return;
  Store.opt.upd = n; Store.keep(); UI.ask('A new version is ready', 'Install it over this one. Your cities stay.', [['update', 'Get it', 'sun'], ['cardx', 'Later', 'line']]);
}).catch(() => { });
})();
