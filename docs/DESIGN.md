# One Inclusive Spades identity

The product direction is modern retro / arcade-inspired: a dark shell, bright accents,
clear HUD, and restrained pixel-influenced decoration. Readable text, clear suits,
predictable interaction, and accessibility take priority. The playable UI now uses
one dark brand shell with mode-specific density and layout, while the optional
original demo screens retain their appearance. Detailed decorative polish is deferred.

`src/styles/tokens.css` starts the shared vocabulary for brand colors, readable
typography, control spacing/sizing, radii, focus geometry, and motion durations.
Existing shared controls begin consuming those tokens using the original values,
so this foundation does not change their appearance. The token colors include the
current dark header and sighted panel palette; future semantic themes should map
those same brand colors to backgrounds, surfaces, content, and state.

## Future presentation structure

- A shared `GameShell`, lobby, hand summary, and end screen establish the identity.
- Shared Button, Panel, Card, HUD, Status, and History primitives own common behavior
  and visual states. Milestone 2 introduces shared buttons, panels, dialogs, cards,
  status, scoreboard, and history views; continue evolving them during polish.
- Keep mode-independent semantic tokens and component styles in one central layer.
  Scope density/readability overrides to a mode attribute on the shared shell.
- Sighted mode can emphasize spatial table layout and compact HUD information.
- Low-vision mode keeps the same brand, with larger type/targets, explicit suit
  labels, stronger contrast, fewer simultaneous panels, and generous spacing.
- Blind mode retains the same game phases, terminology, scores, history, hand review,
  and decisions in linear semantic markup. It is not a separate game or state machine.
- Keep body and control fonts readable; use pixel styling for limited decorative
  accents, never as a requirement to understand rank, suit, score, or instructions.

## Interaction and polish guardrails

Focus, selection, playability, current turn, and winning state need distinct cues
with text equivalents. Current yellow-only focus indicators on light backgrounds
remain a documented baseline issue for the UI accessibility pass; use a sufficiently
contrasting dark or two-color treatment when that pass starts. Validate real computed
contrast, Windows forced colors, zoom/reflow, text spacing, and touch target sizes.

Use the shared motion durations for future movement, flashes, and fades. They become
zero under reduced-motion preference. Provide an instant equivalent and avoid
flashing celebrations, mandatory motion, and gameplay timers tied to animation.
No decorative animations are introduced in the current playable UI.

Use one canonical event vocabulary for the HUD, visible history, and announcements.
Settings, including mode changes, must preserve the current session. Personality
should come through consistent branding and feedback without increasing the number
of steps needed to inspect a hand, bid, play, or review the result.
