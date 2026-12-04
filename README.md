# Inclusive Spades Game

An accessible Spades capstone built with React, TypeScript, and Vite, with blind,
low-vision, and sighted presentations.

Play a complete four-player partnership game against three computer-controlled
players. Blind, low-vision, and sighted modes share one session, including hands,
bids, turns, scores, and history. The original accessibility demos remain available
as optional practice from the lobby.

## Development

Use a current Node.js 22 release (also used in CI), then:

```sh
npm ci
npm run dev
```

Vite serves this project under `/inclusive-spades-game/`.

Open the printed local URL, choose a mode, and press **Start Game**. Use
**Accessibility** to switch modes or choose manual computer pacing. Inspect the
full hand, bid 1–13, and select/confirm playable cards. After each hand, review the
score and start the next hand. Games end at 500 with a higher score; ties continue.
This version keeps progress in memory only: refreshing starts over.

```sh
npm run lint        # ESLint
npm test            # Vitest, engine and React regression tests
npm run test:watch  # Watch tests
npm run build       # Strict TypeScript check and production bundle
npm run preview     # Preview the production bundle
```

## Architecture and rules

- [Shared engine, rules, APIs, testing, and integration plan](docs/ENGINE.md)
- [Modern-retro identity and accessible design-system direction](docs/DESIGN.md)
- [Playable UI, session controller, accessibility, and Milestone 2 validation](docs/SESSION.md)

The initial engine uses a standard 52-card deck, clockwise bidding/play, compulsory
following suit, spades as trump, partnership contracts, bags/penalties, and games to
500. North is the human's computer teammate; East and West are opponents. Nil and
blind nil are deliberately unsupported; each player must bid from 1 to 13.

All rules live in `src/game`, independent of React. `src/session` owns validated
actions and paced computer activity above the mode presentations. Shared components
in `src/ui` derive the HUD, full-hand controls, review tools, and history from that
session. Announcements use the same canonical events as visible history.

Pull requests targeting main run lint, tests, and build. Each push to this new
repository's main branch runs those same checks and then deploys its own Pages site.
Open this inclusive-spades-game folder for independent development and verify its
origin with git remote -v before pushing.

## Independent publication

Repository: https://github.com/chaoticthinker/inclusive-spades-game

Play: https://chaoticthinker.github.io/inclusive-spades-game/

This project has its own Git repository and deployment. Development provenance is
recorded in DEVELOPMENT_HISTORY.md. A local, ignored Git bundle preserves the
original development history in .development-history/original-history.bundle.

Pushes to main run lint, all tests, and the production build before GitHub Pages
publishes the game. Pull requests run the same validation checks.