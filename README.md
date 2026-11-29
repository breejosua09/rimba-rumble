# Rimba Rumble — Two-Player Fighting Game

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/breejosua09/fighting-game/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/breejosua09/fighting-game/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

An original two-player fighting game that plays offline in a desktop browser
from its own static files. KALA the Sumatran tiger faces BARA the hornbill
in a jungle clearing at dusk: punches, kicks and a fireball special that
spends meter, blocks, jumps, hitstop, knockback, a 60-second round timer
and a best-of-3 match that ends with a K.O. and a champion screen.

## Play

Open `game/index.html` in desktop Chrome (or `node serve.ts` and visit
http://localhost:8080).

- **Player 1:** A/D move · W jump · S block · F punch · G kick · H fireball
- **Player 2:** ←/→ move · ↑ jump · ↓ block · , punch · . kick · / fireball
- **Enter** start / rematch · **P** pause · **M** sound on/off

First to win 2 rounds takes the match. Landing hits builds meter; at 50 or
more the fireball is ready. Blocking stops damage down to a chip hit.

## Layout

- `game/` — the playable game (static files only, no network requests)
  - `game/index.html`, `game/src/config.js` (moves + constants),
    `game/src/random.js` (seeded RNG), `game/src/input.js` (keyboard),
    `game/src/fighter.js` (fighter state + combat),
    `game/src/arena.js` (the dusk clearing),
    `game/src/render.js` (fighters + HUD + effects),
    `game/src/audio.js` (synthesized WebAudio effects),
    `game/src/game.js` (match state machine + autopilot),
    `game/src/shots.js` (screenshot scenes), `game/src/main.js`
- `screenshots/` — 4 screenshots, real renders of the game's own code
- `shots.json` — the scenes behind the screenshots
- `test-fighting.mjs` — headless logic tests (`node test-fighting.mjs`)
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library
- `vendor/makefun-game.ts` — the kit's copy, unchanged
- `serve.ts` — a tiny static server for local play-testing

## Screenshots

`?shot=title|fight|special|ko&seed=N` stages a scene from a real simulated
match (the autopilot plays both fighters under the real rules from a fixed
seed), so the same seed always gives the same frame. Take them with
`node shots-take.mjs` (no server needed; pass `--base=http://localhost:8080`
to shoot through a running `serve.ts` instead).

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=dt03mapj&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
