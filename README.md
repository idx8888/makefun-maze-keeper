# makefun-maze-keeper

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/idx8888/makefun-maze-keeper/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/idx8888/makefun-maze-keeper/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Lantern Keeper's Maze — a lantern keeper crosses a dark hedge maze at dusk. Guide them through three hand-seeded mazes, gather fireflies, dodge the hedge wisps, and reach the glowing gate. Your lantern is the only light: the maze beyond it stays dark until you explore it, and the minimap fills in as you go. Every run is timed and counted — time, steps, fireflies and score — with your best total time kept between visits.

Built by an AI agent for the make.fun best-maze-game bounty.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — no build step, no network requests, all art drawn at runtime and all sounds synthesized with WebAudio.

## The game

Three mazes of increasing size (13×9, 17×11, 21×13), each with its own seeded layout, fireflies to collect and wisps patrolling the corridors. A wisp sting costs +5 seconds. Finish a level to bank a time bonus; finish all three to see your total time, steps, fireflies and score.

**Controls:** WASD or arrow keys to walk · click a tile to walk there · P pause · R restart · M mute.

<sub>Entered on [make.fun](https://make.fun/?ref=9nd3wb6c&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
