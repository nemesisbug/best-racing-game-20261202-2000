# Lighthouse Loop — Sunset Grand Prix

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![make.fun rank](https://make.fun/badge/best-racing-game-20261202-2000/nemesisbug/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![make.fun reward](https://make.fun/badge/best-racing-game-20261202-2000/nemesisbug/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A sunset grand prix around a lighthouse island. Four cars, three laps, one checkered
line — a top-down arcade racer that runs offline in a desktop browser from its own
static files.

## The game

The whole circuit is visible in a single frame: a beach island ringed by the sea, a
lighthouse throwing its beam across the infield lagoon, palm trees, kerbed hairpins and
three glowing boost pads on the straights. The track's shape — a long top straight, a
tight left hairpin, a sweeping right kink — reads at a glance.

- **Race:** 3 laps against three rivals (Marina, Violet, Sunny), each with its own
  silhouette and handling. Rubber-banding keeps the field close all race.
- **Drive:** arrows or WASD to steer and throttle, **Space** to drift the tail out
  through the hairpin, **P** to pause, **R** to restart.
- **Depth:** corners reward braking early; the racing line, boost pads and drift
  decide the gaps. Run wide into the sand and the car bogs down.
- **HUD:** lap counter, position, race time, last lap and a big km/h speed readout,
  plus a live minimap of the circuit.
- **Finish:** crossing the checkered line ends the race with your place, total time,
  best lap and the full order — and your best race time is kept for next visit.
- **Sound:** a synthesised engine hum, skid noise and countdown beeps, made with
  WebAudio — no audio files, no network requests.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no dependencies: `game/index.html` plus its ES modules under `game/src/`.

## Shots

`screenshots/` holds four renders of the game's own code, staged with
`?shot=start|corner|finish|results&seed=7` (see `shots.json`): the grid under the red
lights, a lap-2 hairpin drift, the final-lap run to the checkered line, and the results.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library.

## Source map

| File | Job |
| --- | --- |
| `game/src/config.js` | Tuning numbers, palette, track shape, cars, boost pads |
| `game/src/track.js` | The circuit: Catmull-Rom loop, samples, curvature |
| `game/src/physics.js` | Arcade car physics: grip, drift, sand, boost, collisions |
| `game/src/ai.js` | Rival drivers and the screenshot autopilot |
| `game/src/world.js` | The race: countdown, laps, positions, times, particles |
| `game/src/render.js` | Drawing only: island, road, cars, HUD, panels |
| `game/src/input.js` | Keyboard and pointer input |
| `game/src/audio.js` | Synthesised engine, skid and beeps (WebAudio) |
| `game/src/shots.js` | The staged screenshot scenes |
| `game/src/main.js` | Boot and the one loop |
| `game/src/random.js` | Seeded RNG, so shots repeat |
| `main.ts` | The hand-in program |
| `vendor/makefun-game.ts` | The kit's dossier library, unchanged |

Entry for the make.fun bounty
[Make the best racing game](https://make.fun/bounty/best-racing-game-20261202-2000).
All art, sounds and names are original.
