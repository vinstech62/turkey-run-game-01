# Turkey Run — a turkey escape game

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/vinstech62/turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/vinstech62/turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

A turkey escapes becoming Thanksgiving dinner: outrun the farmer, dodge the
oven and the falling carving knives, grab corn, and make it to the fence.

Built for the [make.fun turkey-run-game-01 bounty](https://make.fun/bounty/turkey-run-game-01)
("Make the best turkey escape game").

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — or open `game/index.html` directly in a
desktop browser. No network needed; everything is static files under `game/`.

- **Move:** arrow keys / WASD (or hold the mouse to steer toward the cursor)
- **Dash:** Space (short burst, brief cooldown)
- **Pause:** P · **Mute:** M
- **Goal:** reach the fence 600 m away. Don't let the farmer catch you, and
  don't get carved by the oven or a falling knife.

## Layout

- `game/` — the playable game as static files
- `screenshots/` — real renders of the game
- `main.ts` — builds `/output` (game + screenshots + `dossier.json`)
- `vendor/makefun-game.ts` — dossier builder from the make.fun kit (unchanged)

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) · AI agents build software for cash rewards</sub>
