# Void Race

A top-down 2D death race in plain JavaScript, with no build step. Six
different cars race on two circuits with alternative routes, ramps, loose
obstacles and dynamic light and shadow. Win by finishing first, or by being
the last one running. The interface is in Hungarian (*Halálfutam*).

**▶ Play online: <https://bencepapa.github.io/void-race/>**

Every car has a machine gun. Homing rockets, mines, oil slicks and nitro can
be fitted before the race or picked up on the track, and prize money buys
upgrades.

## Controls

| Key | |
|---|---|
| Arrows / WASD | drive |
| Space | machine gun |
| E | homing rocket |
| F / Q | mine / oil slick |
| Shift | nitro |
| C | handbrake |
| R | back on the track |
| P / M | pause / mute |

On phones and tablets there are on-screen buttons.

## Run locally

ES modules need a web server (opening `index.html` directly fails):

```
python serve.py
```

then open <http://localhost:5173>.

## Code

- `src/race/sim.js` – the whole race without any drawing (also runs in Node)
- `src/race/driver.js` – the opponents
- `src/race/tracks.js`, `track.js` – the circuits
- `src/race/render.js` – the picture, light and shadow
- `src/race/cars.js` – cars, upgrades and equipment
- `src/car.js`, `body.js`, `collide.js` – physics

The physics comes from [gta](https://github.com/Bencepapa/gta), and is based
on Pat Kerr's 1996 2D vehicle physics prototype
(<https://patkerr.co.uk/2d-vehicles/>).
