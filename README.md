# Nagar

A 3D city builder set in a miniature Kanpur, on the Ganga. Draw curving roads and flyovers, zone homes, bazaars and mills, bring water and power, follow any resident through their day, and clean the river until the dolphins come back.

**Play in the browser:** https://vaibhav-cmd-byte.github.io/nagar/

**Android app:** [download Nagar.apk](https://github.com/Vaibhav-cmd-byte/nagar/releases/latest/download/Nagar.apk) (Android 8 or later), then open it to install. The link always gives the newest version.

Runs in the browser on phones, tablets and computers. It needs WebGL 2 (iOS 15 or later, or any recent Chrome, Edge or Firefox).

## Controls

| | Touch | Computer |
|---|---|---|
| Move | One finger | Drag, or W A S D |
| Zoom | Pinch | Scroll |
| Turn | Twist two fingers | Right-drag, or Q E |
| Tilt | Slide two fingers up or down | Right-drag, or R F |
| Inspect | Tap a home, person, vehicle or road | Click |
| Undo | Undo button while building | Ctrl+Z |

On iPhone, use Share, then Add to Home Screen, for full screen and safer saves.

## Roads

Pick **Roads**, choose a road, then drag on the map.

| Mode | What it does |
|---|---|
| Free | Follows your finger: curves, loops, ring roads. Slide back along the line to rub it out |
| Straight | A straight road at any angle |
| Grid | Fills a box with streets |
| Change | Turns a road you drag over into another kind |
| One-way | Traffic runs the way you draw |

A **flyover** (from 900 people) carries traffic over the junctions of a jammed road. A **tunnel** (from 3,000 people) goes under anything, including the railway.

Tap any road, then **Who uses it?** to see where its traffic lives and works.

## Running the city

- **Mohalla rules** (menu): ban lorries, allow a night bazaar, keep buildings low and more, one locality at a time.
- **Service budgets** (tap the money panel at the top left): spend more or less on water, clinics, schools, police, fire, cleaning and transport.
- **Bank** (menu, or the money panel): borrow against the city's income. When the treasury is in minus, the loan stands at the top of the money panel.

## Loans

Pick a lender, an amount and the years. The game shows the EMI, all the interest, and what the city has left each month before you take it.

| Lender | Opens at | Lends up to | Good to know |
|---|---|---|---|
| Sahkari Bank | 50 people | ₹10 L | Lends even when the city loses money. The most expensive |
| Nagar Vikas Bank | 800 people | ₹1 Cr | The EMI has to fit in what the city saves each month |
| City bond | 5,000 people | ₹5 Cr | Only interest each month, then the whole sum on the last day |

- The **credit rating** runs from AAA to D. It decides who lends, how much, and at what interest. The bank page lists every reason for it.
- The EMI goes out on the **1st of every month**. If the treasury cannot cover it, it bounces: a late fee, and the rating drops for two years.
- After **three** bounced EMIs in a row the bank sends a notice. It then takes six EMIs even from an empty treasury, and nobody else lends.
- You can pay early, all or a part, without a fee. After a bounced EMI you can ask once for a smaller one, over a longer time.
- Loans of ₹10 L taken before there were banks keep their old terms: 0.8% a month, paid back whenever you like.

## Saves

The city saves itself in the browser every 45 seconds and whenever you leave the page. After two minutes of play it also gets an online copy, refreshed every three minutes, and a 12-letter save code.

- **New phone, or a browser that forgot everything:** Load a city, type the save code, Open. The code is under Menu, Save and load.
- **Two phones:** use the same code on both. If both moved on, the game asks which city to keep.
- **No internet:** the game plays and saves as usual, and catches up later.
- **From the browser to the app, or back:** they keep separate saves too. Type the save code in the other one.
- **Safari and the Home Screen app keep separate saves on iPhone.** The save code moves a city from one to the other.
- Whoever has the code can change the city, so keep it private. Delete online copy closes a code for good.

## Run it locally

There is nothing to install or build. Open `index.html` in a browser, or serve the folder:

```
python3 -m http.server 8000
```

## Where things are

| File | What it does |
|---|---|
| `js/data.js` | Buildings, prices, goals, events, lenders, names and messages |
| `js/sim.js` | Time, weather, people, jobs, traffic, money, loans and the river |
| `js/world.js` | The land, buildings, undo and saving |
| `js/roads.js` | Roads: curves, junctions, flyovers, tunnels and one-way streets |
| `js/mesh.js`, `js/chunk.js` | Every 3D shape, made from code |
| `js/gl.js`, `js/shaders.js` | The WebGL 2 renderer |
| `js/agents.js` | Vehicles, people, trains, metro and boats |
| `js/audio.js` | Sound and generated music |
| `js/store.js` | Saves on the phone |
| `js/cloud.js`, `server/` | Online copies and save codes |
| `js/app.js`, `android/` | The Android app |
| `js/ui.js`, `js/input.js`, `css/nagar.css` | Interface and controls |
| `js/preset.js` | The grown city used for Purana Kanpur and the title screen |

## Changing the game without breaking cities

A save carries its own land and the names of its buildings, goals and mohalla rules, so most changes are safe: new ones anywhere in the list, new prices, a different river or roads for new cities.

Five rules:

1. If you rename a building's key in `js/data.js`, add the old and new key to `RENAMED` in `js/store.js`. If you remove a building, it disappears from old cities and the player is told.
2. Never change the `V1` lists in `js/store.js`. They open the cities saved by the first versions of the game.
3. Never rename a lender in `D.BANKS`. A running loan keeps its own interest and EMI, so you can change prices and limits for new loans at any time.
4. If the save itself needs a new shape, raise `St.V` and keep reading the older ones.
5. Run `node tests/saves.mjs` before you push (about a minute). It opens real old cities in the changed game, compares every building and road, and plays through loans.

## The Android app

`android/` packs the same game into an APK, so it opens without internet. Every push to `main` that changes the game builds a new one and puts it on the Releases page. The app offers new versions on its title screen, and they install over the old one without losing cities.

- To try a change first, push it to a branch called `try-android`. It gets built and played on two virtual phones, Android 12 and 14, and nothing is published. What they saw lands in the branches `try-android-seen-31` and `try-android-seen-34`.
- The signing key in `android/` is public. That is fine for sharing the APK yourself. The Play Store needs a private key of your own.

## The save server

`server/` is a small Cloudflare Worker with a D1 database, both inside the free plan. It is already running, and the game needs no key or token for it. It only answers the published page, so a copy on your own computer plays without online saves.

Is it up? Open https://vaibhav-cmd-byte.github.io/nagar/server/check.html. It stores a pretend city, reads it back and deletes it.

The server rarely changes. To test it, run `npm test` in `server/` (Node 22.13 or later). To publish a change, run `npx wrangler deploy` there and sign in when it asks.

All art, sound, music and code here were made for this game. It uses no game engine or library, and loads two typefaces from Google Fonts.
