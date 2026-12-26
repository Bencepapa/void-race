# Void Race

A top-down 2D death race in plain JavaScript, with no build step. Six
different cars race on nine circuits (also mirrored and reversed) with alternative routes, ramps, loose
obstacles and dynamic light and shadow. Win by finishing first, or by being
the last one running. The interface speaks
English, German, Italian and Hungarian (*Halálfutam*).

**▶ Play online: <https://bencepapa.github.io/void-race/>**

Every car has a machine gun. Homing rockets, mines, oil slicks and nitro can
be fitted before the race or picked up on the track, and prize money buys
upgrades.

## Controls

These are the default keys; all of them can be changed in the settings.

| Key | |
|---|---|
| Arrows / WASD | drive |
| Down + steer, at speed | drift |
| Space | machine gun |
| E | homing rocket |
| F / Q | mine / oil slick |
| Shift | nitro |
| C | handbrake |
| R | back on the track |
| P / M | pause / mute |

On phones and tablets the left thumb steers with a stick (the car goes where you
point it, or left/right only: pick in the settings) and the right one fires, brakes
and drops things. The car accelerates by itself and slows down for sharp bends.

After a crash, a swim or getting lost the car is soon put back on the road, a
little ahead and already rolling, and the opponents wait up a bit.

## Run locally

ES modules need a web server (opening `index.html` directly fails):

```
python serve.py
```

then open <http://localhost:5173>.

## Android

`android/` wraps the same files in a full-screen WebView that works offline and
asks for no permissions. Every push to `main` builds a debug APK (the *Debug APK*
workflow, under the run's artifacts); locally: `gradle -p android assembleDebug`.

## Code

- `src/race/sim.js` – the whole race without any drawing (also runs in Node)
- `src/race/driver.js` – the opponents
- `src/race/campaign.js` – the campaign's eighteen stages; `foes.js` – the convoy, its escort and the boss
- `src/race/board.js` – the track on the table in the menu, in perspective
- `src/race/scene.js` – the menu's road scene, turntable and rusty plates; the title font is Saira Stencil One (OFL, `concept/fonts`)
- `src/race/i18n.js` – the texts in all four languages (the Hungarian one is the key)
- `src/race/keys.js` – the keyboard and its remapping
- `src/race/sfx.js` – clicks, clanks, pick-ups and horns, computed as struck objects
- `src/race/kit.js` – what each upgrade looks like on a car
- `src/race/music.js` – the menu's theme, played by code; name a recording in `FILE` to use that instead
- `src/race/engine.js` – engine sounds and the gearbox (`audio.js` plays them)
- `src/race/assist.js` – touch steering and automatic throttle
- `src/race/tracks.js`, `track.js`, `themes.js` – the circuits and what stands beside them
- `src/race/render.js` – the picture, light and shadow
- `src/race/cars.js` – cars, upgrades and equipment
- `src/car.js`, `body.js`, `collide.js` – physics

The physics comes from [gta](https://github.com/Bencepapa/gta), and is based
on Pat Kerr's 1996 2D vehicle physics prototype
(<https://patkerr.co.uk/2d-vehicles/>).
