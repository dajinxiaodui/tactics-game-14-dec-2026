# tactics-game-14-dec-2026

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/dajinxiaodui/tactics-game-14-dec-2026/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/dajinxiaodui/tactics-game-14-dec-2026/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Emberfall Accord** — a complete turn-based tactics game in the browser. Six Lantern Wardens (Warden, Lantern Archer, Tidecaller, Skirmisher, Ember Sage, Pikeman) hold the west bank of a flooded causeway against seven Rust Husks and the Bell Wraith crossing the only bridge. Units act one at a time in speed order on the turn-order bar; blue tiles show movement (terrain costs apply), red foes and green mend targets show ranges, and hovering a foe gives a full damage forecast — damage, hit %, crit, splash, counterattack and every reason (wood/ruin cover, high-bank bonus, flanking, Shieldwall). Terrain changes the plan: woods and ruins give cover, high banks extend bows, tide shrines mend, floodwater is impassable, and the bridge is the chokepoint. The husk AI scores every reachable tile and target, prefers kills and cover, mends its wounded and advances across the bridge. Rout the whole enemy force to win; lose your wardens and the bell tolls. Animated moves, projectiles, damage numbers, battle log, danger-zone overlay, synthesized sound, mouse and keyboard play, fully offline.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or serve `game/` with any static file server and open `game/index.html` in desktop Chrome. No network, no build step, no dependencies.

Hand in / rebuild the dossier:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=qtgxrqfw&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
