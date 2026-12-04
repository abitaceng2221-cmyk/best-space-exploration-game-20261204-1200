# Vela Drift — Chart of the Hollow Stars

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/abitaceng2221-cmyk/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/abitaceng2221-cmyk/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A complete, original space exploration game that runs offline in a desktop
browser from static files. Pilot the survey ship *Vela* across a seeded star
map of named planets, stations, asteroid fields and nebulae. Scan worlds to
reveal their wonders, land and drive a rover over alien surfaces to gather
samples, spend minerals at stations, choose upgrades as discoveries pile up,
and bring the chart home before fuel, oxygen or hull run out.

Entry for the [make.fun bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

## Objective

Chart **5 wonders** and gather **120 science**, then return to the home
beacon. You lose if your hull breaks, your oxygen runs out on a surface, or
you drift stranded with empty tanks.

## How to play

Open `game/index.html` in a desktop browser (or serve the `game/` folder with
any static file server). No network, accounts or downloads are needed.
Add `?seed=1234` to the URL for a different galaxy.

| Input | Action |
| --- | --- |
| Mouse | Aim the ship |
| W / ↑ | Thrust (burns fuel, builds drift) |
| S / ↓ | Brake / reverse thrust |
| A, D / ←, → | Strafe / rotate |
| Space or click | Scan pulse — reveals planets, sites and wonders |
| Click a planet | Set a course marker and route line |
| E | Land on a nearby planet / lift off from the lander |
| F | Dock at a nearby station (refuel, repair, oxygen for minerals) |
| WASD / arrows | Drive the rover on a surface |
| 1 / 2 / 3 | Choose an upgrade when a discovery offers one |
| C | Star chart |
| P | Pause |
| H | Help |
| M | Mute |
| R | Restart |

## Layout

- `game/` — the playable static game (`index.html` plus `src/` modules).
- `screenshots/` — four renders of the real game.
- `main.ts` — entry program that copies the game and screenshots to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`.
