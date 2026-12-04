# Shared Spades foundation

The first milestone added this tested engine without replacing the accessibility
demos. Milestone 2 now connects it to a fully playable shared UI; see [SESSION.md](SESSION.md).
The original demos remain optional practice in the lobby. There is no server,
deployment, or merge required to use this module.

## Rules

- North (Maya) and South (human) are partners. East (Sam) and West (Theo) are partners.
- Clockwise order is North, East, South, West. North deals the first hand by default.
- Deal thirteen cards to each player from a shuffled, standard 52-card deck.
- The player left of the dealer bids first and leads the first trick. The dealer
  rotates clockwise after each hand. Trick winners lead subsequent tricks.
- Each player bids an integer from 1 through 13. Partnership bids are added,
  even when the total exceeds 13. **Nil and blind nil are not supported.**
- Follow the led suit if possible; otherwise play any card. Spades are trump.
- Do not lead spades until broken, unless the entire remaining hand is spades.
  The first spade played breaks spades, including an all-spades opening lead.
- The highest trump wins; with no trump, the highest card of the led suit wins.
- Successful contracts score 10 times the team bid plus one per overtrick.
  Failed contracts lose 10 times the team bid and retain existing bags.
- Each overtrick adds a bag. Every ten bags costs 100 points; retain excess bags.
  Multiple thresholds in a single hand are supported.
- Score only after thirteen tricks. A team wins at 500 or more only if it has the
  higher final score. If tied, play another hand. Negative scores do not end a game.

## Modules and ownership

| Module | Responsibility |
| --- | --- |
| `models.ts` | Readonly cards, rank/suit unions, seats, teams, bids, tricks, scores, phases, actions, history |
| `cards.ts` | Card names/identity, standard deck, Fisher–Yates shuffle, clockwise deal |
| `rules.ts` | Legal cards, invalid-play reasons, partial and completed trick winners |
| `scoring.ts` | Pure contract/bag scoring and final-score winner selection |
| `engine.ts` | Immutable, validated state transitions and hand/game progression |
| `computer.ts` | Private-hand/public-information projection and initial strategy |
| `index.ts` | Public engine exports; imports no React code |

`GameState` is the one session, independent of information mode. It includes current
hands and trick, bids, turn, per-player trick counts, partnership totals, completed
hand summaries, and typed chronological events. Do not instantiate separate games
inside the three mode components.

`applyAction` returns a new state without modifying the previous state. Models are
readonly at compile time, not frozen in production. Consumers must not mutate them.
Invalid actions throw `GameRuleError` with a stable `code` and human-readable reason.
The engine validates its action boundary, assuming state was produced by the engine.
Loading arbitrary persisted state will require a versioned validation/migration layer.

## API example

```ts
import {
  applyAction, createGame, getPlayerView, chooseComputerAction,
} from './src/game'

let session = createGame() // North deals; East bids first

// A controller dispatches one action at a time; no privileged computer mutation.
if (session.turn) {
  const view = getPlayerView(session, session.turn)
  const action = chooseComputerAction(view)
  if (action) session = applyAction(session, action)
}

// Human bids and plays use the exact same boundary:
// session = applyAction(session, { type: 'bid', player: 'south', tricks: 3 })
// session = applyAction(session, { type: 'play', player: 'south', card })

if (session.phase === 'hand-complete') {
  session = applyAction(session, { type: 'next-hand' })
}
```

The example chooses one action for illustration. The UI controller must schedule
computers only and wait for human input when South has the turn. Summary screens
should explicitly dispatch `next-hand`; `game-over` rejects further play/advancement.
Start a separate session with `createGame` to restart a completed game.

`createGame({ random, dealer })` and `applyAction(state, nextHandAction, random)`
accept a random source for deterministic tests. Production defaults to `Math.random`.
The source must return finite values in [0, 1). No timers or UI effects run in the engine.

## Computer players and privacy

`getPlayerView` copies only the player's hand plus public bids, scores, trick counts,
current/completed tricks, phase, and turn. It does not expose other hands or deck order.
`chooseComputerAction` accepts this projection, not `GameState`. Its actions still
pass through the same turn, phase, ownership, following-suit, and trump validations.

The initial strategy estimates bids from high cards and trump length. It conserves
trump, avoids overtaking a winning partner, and chooses the cheapest sufficient
winner while the partnership still needs tricks. It is deterministic and legal,
not an expert strategy: no search, difficulty levels, inference, or learning yet.
The single-player application's full state remains available locally; this boundary
prevents accidental strategy access, not malicious client inspection.

## Events, history, and accessibility

History events describe hand starts, bids, plays, spades breaking, completed tricks,
hand scores, and game completion. Completed hand summaries retain all thirteen
tricks and score breakdowns. Card conservation counts hands, the active trick, and
completed tricks for the current hand; history contains the same facts
and must not be counted as additional physical cards.

The UI integration follows these requirements (implementation in [SESSION.md](SESSION.md)):

1. Own one session in a provider/controller above all three presentation modes.
2. Dispatch human and computer commands through `applyAction`; keep selected cards,
   confirmation, dialogs, and information mode outside the engine.
3. Render each full remaining hand. Use `playError` for eligibility explanations,
   and check phase/turn too. Unplayable cards remain inspectable.
4. Derive all HUD values and review tools from that session. Switching modes must
   not restart the game or consume an action.
5. Schedule computer actions outside the reducer, canceling stale timers on restart
   and avoiding duplicate dispatch under React StrictMode. Never advance on an
   animation-completion callback. Support pause and player-controlled pacing.
6. Translate newly appended history events into visible history and queued live
   announcements. Preserve repeat/detail controls, with equivalent information in
   every mode; avoid moving focus for each computer play.
7. Restore focus after confirmation cancellation and settings closure. Test the
   full flow with keyboard, actual screen readers, magnification, and mobile devices.

## Validation

`npm test` runs Vitest once; `npm run test:watch` watches. Engine tests use Node;
React regression tests opt into jsdom and use Testing Library/user-event. The suite
checks deck uniqueness, deterministic dealing, illegal actions, immutability, trump,
following suit, bag boundaries, score ties, thirteen-trick hands, multi-hand games,
card conservation after every action, computer privacy, and all three existing demos.
Seeded simulations automate all four seats only in tests, including the human seat.
They are bounded so a progression bug fails rather than loops forever.

The regression tests validate DOM behavior; they are not a screen-reader conformance
assessment. CI runs lint, tests, and production build without deploying the site.
