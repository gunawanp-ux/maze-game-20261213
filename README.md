[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/gunawanp-ux/maze-game-20261213/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/gunawanp-ux/maze-game-20261213/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# Lantern Labyrinth

A fogbound maze game for the desktop browser. You are the lantern-keeper,
crossing five hand-tuned depths where your light reaches only a few cells.
Gather every moon-gem to wake the violet exit portal, then step through —
every run is timed, every step counted, and the map on the right fills in
behind your light as you explore.

## How to play

- **WASD / arrow keys** — walk (hold to keep walking)
- **Click any cell** — pathfind there automatically (BFS route, dotted preview)
- **Enter** — begin / descend · **P** — pause · **R** — restart depth · **M** — mute
- Collect all moon-gems in a depth to wake the portal; its violet glow then
  leaks through the fog so you can hunt it down.
- Clear all five depths to escape, then keep going into the Endless Dark.

## Features

- Procedural mazes (recursive backtracker + braided loops), seeded and
  reproducible via `?seed=N`; screenshot scenes via `?shot=start|play|end`
- Lantern fog with flickering radial light, explored-cell tint, golden trail
- Live minimap that fills as you walk, with gems, portal and keeper marked
- HUD: level name, timer, steps, gems, portal state; panel with explored %,
  shortest-route par, and run time
- Particles, floating pickups, screen shake, WebAudio blips (mutable)
- Moon-gems glimmer through the fog, so the hunt always has a beacon
- Zero dependencies, no network: open `game/index.html` via any static server

## Run

```sh
python3 -m http.server -d game 8080   # then open http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the dossier
```

MIT licensed — see `LICENSE`.
