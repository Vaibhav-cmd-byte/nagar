# Nagar

A 3D city builder set in a miniature Kanpur, on the Ganga. Draw roads, zone homes, bazaars and mills, bring water and power, follow any resident through their day, and clean the river until the dolphins come back.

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
| `js/world.js` | The land, roads, undo and saving |
| `js/mesh.js`, `js/chunk.js` | Every 3D shape, made from code |
| `js/gl.js`, `js/shaders.js` | The WebGL 2 renderer |
| `js/agents.js` | Vehicles, people, trains, metro and boats |
| `js/audio.js` | Sound and generated music |
| `js/ui.js`, `js/input.js`, `css/nagar.css` | Interface and controls |
| `js/preset.js` | The grown city used for Purana Kanpur and the title screen |

All art, sound, music and code here were made for this game. It uses no game engine or library, and loads two typefaces from Google Fonts.
