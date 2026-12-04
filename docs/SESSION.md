# Milestone 2: one playable session

The default lobby now starts a complete game of partnership Spades against three
computer-controlled players. South is the human; North (Maya) is the teammate.
East (Sam) and West (Theo) are the opposing team. All three information modes use
the same engine state, decisions, scores, and history.

## Run and play

Run `npm ci` when dependencies are missing, then `npm run dev`. Open the local URL
printed by Vite, normally `http://localhost:5173/inclusive-spades-game/`.

Choose an information mode and press **Start Game**. Inspect the full hand, bid
1–13 when it is your turn, and select a playable card. Review the card and confirm
or cancel. Other cards can always be inspected, with explicit eligibility reasons.
After thirteen tricks, review both partnerships' scoring breakdown and start the
next hand. Play continues until a team has at least 500 points and the higher score.
Use **Start new game** after game over; restarting during play requires a confirmation.

**Accessibility** is available in the header throughout the game. It changes mode
without redealing or resetting any game data. Computer pacing can be quick (350ms),
normal (1 second), relaxed (2 seconds), or manual. Manual pacing requires **Continue
computer turn** for each bid/play and stops for human decisions. **Pause computers**
lets the player inspect the table at their own pace. Human turns have no time limit.

**Rules and help**, **Review game state**, full-hand inspection, shared event/trick
history, and **Repeat last message** are available in every mode. Review history by
hand, including previous hands. Dialogs suspend computers, trap keyboard focus,
close with Escape, and restore focus to their opener. Playing a card restores focus
to the hand heading if the original card has left the hand.

The old demonstrations remain accessible from **Practice accessibility demo** in
the lobby, with their original regression tests. Practice does not create a second
live match; it is a separate, explicitly labeled historical demonstration.

## Architecture

| Layer | Responsibility |
| --- | --- |
| `src/game` | Existing framework-independent rules, action validation, deals, scoring, strategy, and typed history |
| `src/session/controller.ts` | One session, engine dispatch, timers, pause/manual pacing, errors, and notice batches |
| `src/session/presentation.ts` | Canonical names, event descriptions, turn/state summaries, card-eligibility explanations |
| `src/session/useAnnouncements.ts` | Persistent polite live region queue, repeat requests, and old-match queue cancellation |
| `src/App.tsx` | Owns the controller above mode presentations; lobby, preferences, review/settings/card dialogs |
| `src/ui` | Shared semantic buttons, panels, focus-managed dialogs, scoreboard, bidding, hand, table, summaries, history |
| `src/styles` | Shared brand tokens and scoped mode density/presentation rules |

The controller is a small external store read by React through `useSyncExternalStore`.
Its constructor does not deal or schedule anything. Start/deal actions happen in
event handlers rather than a React reducer, avoiding random-source consumption
during StrictMode render replays. Engine state stays immutable.

The store schedules at most one computer timeout. Each callback checks snapshot
identity before acting. Updates, pauses, dialogs, restarts, pace changes, and the
last subscriber disconnecting cancel the timeout. Resubscribing in StrictMode
resumes one timer. Computer decisions receive only `getPlayerView` and return
ordinary actions through `applyAction`. The human can only submit South's bids/cards.

Information mode and draft UI selections stay outside the engine. Mode changes
do not remount the game view. History browsing and draft bids survive those changes.
Only starting a new match remounts per-match UI state.

Each accepted engine action produces a notice containing the newly appended history
events, using the same formatter as visible history, followed by current turn context.
Notices are queued rather than replacing unspoken events. Repeated/review messages
can be inserted ahead of pending notices without losing them. A new match clears
old queued notices. Live-region updates clear briefly before repeating identical text.
Actual speech duration depends on the screen reader; manual pacing gives explicit
player control when automatic updates arrive faster than speech can finish.

## Shared identity and modes

All real-game modes use one dark brand shell and the same shared primitives. Sighted
mode uses a spatial table and compact scoreboard. Low vision enlarges text, controls,
and cards and stacks complex panels. Blind mode uses linear trick order and a
structured hand grouped by suit, with full card names, descriptions, review, and repeat.
No global character shortcuts are installed in the real game. Keyboard actions use
standard controls. Motion is disabled under reduced-motion preferences; no gameplay
transition depends on animation. Forced colors retain turn/playability outlines.

## Verification and limitations

`npm test`, `npm run lint`, and `npm run build` validate the implementation. Tests
cover controller subscription/timer lifecycle, stale actions, manual/automatic pacing,
human bidding/play, focus restoration/trapping, mode continuity, inspect-only cards,
shared announcements/history, subsequent hands, and an entire UI match in each mode.
The original 79 engine/demo tests remain in the suite. UI match tests act only through
rendered controls, with seeded deals and manual pacing; they do not inject a game-over
state or automate the human through private controller methods.

Browser checks include the lobby, actual bidding/play, card-cancel focus restoration,
settings focus restoration, mode changes, and narrow 360px layouts. Automated DOM
tests and browser checks do not replace testing with NVDA/JAWS/VoiceOver or users.

There is no save/resume across refresh, multiplayer/networking, difficulty selection,
nil/blind nil, or final decorative arcade polish yet. The engine's initial strategy
is intentionally basic. Preferences and session data remain local to this mounted tab.
No deployment or main-branch merge is part of this milestone.
