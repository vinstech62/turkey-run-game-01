# Turkey Run — a turkey escape game

A turkey escapes becoming Thanksgiving dinner: outrun the farmer, dodge the
oven and the carving knife, grab corn, and make it to the fence.

Built for the [make.fun turkey-run-game-01 bounty](https://make.fun/bounty/turkey-run-game-01)
("Make the best turkey escape game").

## Play

Open `game/index.html` in a desktop browser (no network needed) or run
`node serve.ts` and open http://localhost:8080.

- **Move:** arrow keys / WASD (mouse steer also works)
- **Dash:** Space (short burst, brief cooldown)
- **Goal:** survive, collect corn, reach the fence — don't get caught by the
  farmer, the oven, or a falling carving knife.

## Layout

- `game/` — the playable game as static files
- `screenshots/` — real renders of the game
- `main.ts` — builds `/output` (game + screenshots + `dossier.json`)
- `vendor/makefun-game.ts` — dossier builder from the make.fun kit (unchanged)
