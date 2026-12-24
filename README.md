# Nagar

A 3D city builder set in a miniature Kanpur, on the Ganga. Draw curving roads and flyovers, zone homes, bazaars and mills, bring water and power, follow any resident through their day, and clean the river until the dolphins come back.

**Play:** https://vaibhav-cmd-byte.github.io/nagar/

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

## Run it locally

There is nothing to install or build. Open `index.html` in a browser, or serve the folder:

```
python3 -m http.server 8000
```

## Where things are

| File | What it does |
|---|---|
| `js/data.js` | Buildings, prices, goals, events, names and messages |
| `js/sim.js` | Time, weather, people, jobs, traffic, money and the river |
| `js/world.js` | The land, buildings, undo and saving |
| `js/roads.js` | Roads: curves, junctions, flyovers, tunnels and one-way streets |
| `js/mesh.js`, `js/chunk.js` | Every 3D shape, made from code |
| `js/gl.js`, `js/shaders.js` | The WebGL 2 renderer |
| `js/agents.js` | Vehicles, people, trains, metro and boats |
| `js/audio.js` | Sound and generated music |
| `js/ui.js`, `js/input.js`, `css/nagar.css` | Interface and controls |
| `js/preset.js` | The grown city used for Purana Kanpur and the title screen |

All art, sound, music and code here were made for this game. It uses no game engine or library, and loads two typefaces from Google Fonts.
