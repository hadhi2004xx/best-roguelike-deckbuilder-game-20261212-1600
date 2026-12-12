# ASHLEDGER

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/hadhi2004xx/best-roguelike-deckbuilder-game-20261212-1600/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/hadhi2004xx/best-roguelike-deckbuilder-game-20261212-1600/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

A roguelike deckbuilder where every number is on the table. Climb 9 floors
of the counting house through a branching map of battles, elites, shops,
rest rooms and priced gambles, building a deck card by card, until
THE AUDITOR opens your account at the top.

What makes it different: the forecast. Every enemy intent is priced in the
open (ATK 12 x2 = 24), a live panel shows incoming damage, your Block, and
exactly what gets through, and every card in hand carries its expected
value and value per energy. The deck viewer shows composition, average
cost and damage per energy. Poison that will kill before an enemy acts is
already subtracted from the forecast. Runs are seeded and the seed is
printed in the HUD, so any run can be replayed and audited.

- 19 cards: attacks, skills, a power; draw, discard, exhaust
- 6 enemy kinds with intent tables, including the boss
- Block, Poison, Weak, Vulnerable, Strength
- 1-of-3 card rewards, elite relic drops, a shop with card removal
- 6 relics, events with priced choices, rest or rewrite
- Keyboard and mouse: click cards and targets, 1-9 play, E end turn, D deck
- Synthesized sound, no audio files, no network, no dependencies

## Play

Serve the `game/` folder with any static server, or:

```sh
node serve.ts
# open http://localhost:8080
```

Screenshot presets (real sim states): `?shot=combat|map|reward|boss&seed=7`.

## Entry program

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
vendored make.fun library in `vendor/makefun-game.ts` (unchanged from the
competition kit).

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed. Original idea, names, art and sound, built for the make.fun
competition `best-roguelike-deckbuilder-game-20261212-1600`.
