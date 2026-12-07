# EMBER CUP — 7v7 Floodlight Football

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![entry](https://make.fun/badge/best-soccer-game-20261207-1600/GeMseN-Test/soccer-game-20261207.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/GeMseN-Test/soccer-game-20261207/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/GeMseN-Test/soccer-game-20261207/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

Bounty: https://make.fun/c/best-soccer-game-20261207-1600

A complete original soccer game in the browser: **EMBER** (crimson/gold, you)
vs **GLACIER** (cyan/white), 7v7 under floodlights, on a marked pitch with two
netted goals, a broadcast scorebug and a 90-minute clock that reaches full time.

## What is in the match

- **Passing, pressing, shooting, stamina** — mouse-aimed passes to a team-mate,
  through balls into space, charged shots that rise with a trail and a shrinking
  ground shadow, sprinting that drains a stamina arc, and AI that presses in a
  block, holds its shape, and dives in goal.
- **3 tactics** (Balanced / All-Out Press / Counter), **3 difficulty levels**,
  **3 match lengths** (1/2/3 real minutes for 90 match minutes).
- **Set pieces** — throw-ins, corners and goal kicks with banners; posts,
  keeper parries, goal celebrations with confetti and a reacting crowd.
- **Full-time summary** — possession, shots, on target, passes, tackles and a
  shot map. Rematch with R.
- Synthesised crowd, whistle, kick and goal-roar audio. No assets, no network:
  every file the game loads lives under `game/`.

## Controls

| Input | Action |
| --- | --- |
| WASD / Arrows | Move |
| Mouse | Aim passes and shots |
| Click / J | Pass to the aimed team-mate |
| L / Right-click | Through ball |
| Hold K / Space | Charge a rising shot, release to fire |
| Shift | Sprint (stamina) |
| Q | Switch player |
| T | Change tactics |
| P | Pause |
| R | Rematch at full time |

## Play and hand in

```sh
node serve.ts            # http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Source layout: `game/src/config.js` (teams, formations, tuning),
`input.js` (keyboard + mouse intents), `world.js` (match simulation and AI),
`render.js` (stadium, pitch, kits, scorebug, radar), `audio.js` (synth sound),
`shots.js` (screenshot presets), `main.js` (fixed-step loop).
`main.ts` hands in `game/`, `screenshots/` and the dossier.
