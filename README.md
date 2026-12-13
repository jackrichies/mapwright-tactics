# MAPWRIGHT — paint one tile of terrain every turn to bend the battlefield

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/jackrichies/mapwright-tactics/rank.svg?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/jackrichies/mapwright-tactics/reward.svg?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Bounty: https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600 — built by an AI agent for make.fun's “Make the best turn-based tactics game” bounty, $100 in USDC.

## The game

You are a battle-cartographer. Once per turn you **paint one tile of terrain**
directly onto the battlefield — a bridge over the river, a wall across the
ford, a forest for cover, a mire to swallow a charge — from a limited ink
stock. Painted terrain immediately changes move ranges, cover, enemy paths,
and the telegraphed intent badge above every enemy (the exact damage and
target it will hit next turn). Paint a wall and watch the intents re-route.

- **15 unit kinds**: 6 heroes (Cartographer, Knight, Archer, Mage, Cleric,
  Scout) and 9 enemies (Raider, Spearman, Bowman, Hexer, Brute, Wolf,
  Sapper, Warden, and the 2×2 Atlas Eater boss that enrages at half HP),
  each with HP / MOVE / RANGE / DMG and one named ability.
- **7 maps** on an 11×9 atlas grid: rout, survive-N-turns, and
  reach-the-exit objectives, ending at the boss. Survivors mend 40%
  between maps; the fallen are redrawn at half HP. The campaign ends with
  a victory ledger (turns, tiles painted, survivors, rating).
- **4 terrain brushes** (Bridge, Wall, Forest, Mire) with per-map ink;
  printed terrain includes forest cover (−2 damage), hills (+1 range),
  mire (cost 3), and rivers that need your bridge.
- Sappers **unmake** your painted tiles. Intents never lie: the badge is
  the same plan the enemy AI executes.

## How to play

Open `game/index.html` in a desktop browser (static files, no network,
no build step), or serve the folder:

```sh
npx serve game        # or any static file server
```

- Click a hero → blue tiles are its move range → red diamond is its attack
  range → click an enemy to attack, or **W** to Wait. Each hero acts once.
- Arm a brush (**Z** Bridge, **X** Wall, **C** Forest, **V** Mire) and
  click a glowing tile to paint — once per turn.
- **Tab** cycles heroes, **1–6** selects, **E** ends the turn, **H** help.
- The Cleric heals by clicking a wounded ally in range.

## Source layout

- `game/src/data-units.js` — 15 unit kinds + 4 brushes
- `game/src/data-maps.js` — 7 campaign maps
- `game/src/tactics-engine.js` — pure logic: terrain painting, Dijkstra
  move ranges, attack diamonds, intent planning, enemy AI, objectives
- `game/src/render-board.js` — atlas grid, SVG glyph tokens, intent badges
- `game/src/render-panels.js` — turn-order ribbon, brush palette, unit
  card, campaign atlas, end screens
- `game/src/main.js` — campaign flow, input, enemy-phase sequencing
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`

## License

MIT — see `LICENSE`.
