import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Card, RandomSource } from './game'
import { cardId, getCardName, PLAYERS } from './game'
import { SessionController } from './session/controller'
import type { Pace } from './session/controller'
import { cardAvailability, describeGame, describeTurn, modeNames, playerName, teamName } from './session/presentation'
import type { InformationMode } from './session/presentation'
import { useAnnouncements } from './session/useAnnouncements'
import { GameView, Rules } from './ui/GameView'
import { Button, Dialog } from './ui/Primitives'
import './styles/game.css'

const DemoApp = lazy(() => import('./DemoApp'))
type Modal = ({ kind: 'accessibility' | 'rules' | 'review' | 'restart' } | { kind: 'card'; card: Card }) & { opener?: HTMLElement }

function ModeChooser({ mode, onMode, prefix }: { mode: InformationMode; onMode: (mode: InformationMode) => void; prefix: string }) {
  return <fieldset className="mode-chooser"><legend>Information mode</legend>
    {(Object.keys(modeNames) as InformationMode[]).map(value => <label key={value} className={mode === value ? 'chosen-mode' : ''}>
      <input type="radio" name={`${prefix}-mode`} value={value} checked={mode === value} onChange={() => onMode(value)} />
      <strong>{modeNames[value]}</strong>
      <span>{value === 'blind' ? 'Linear play, structured hand review, repeatable announcements.' : value === 'low-vision' ? 'Larger text and controls, explicit suits, simpler layout.' : 'Spatial table, compact scoreboard, visual card selection.'}</span>
    </label>)}
  </fieldset>
}

export default function App({ random }: { random?: RandomSource }) {
  const [controller] = useState(() => new SessionController({ random }))
  const session = useSyncExternalStore(controller.subscribe, controller.getSnapshot)
  const [mode, setMode] = useState<InformationMode>('sighted')
  const [modal, setModal] = useState<Modal | null>(null)
  const [showDemo, setShowDemo] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const { message, announce, repeat } = useAnnouncements(session.notices, session.match)
  const game = session.game
  const stage = !game ? 'lobby' : game.phase === 'game-over' ? 'game-over' : game.phase === 'hand-complete' ? 'hand-complete' : 'active'
  useEffect(() => { heading.current?.focus() }, [stage, game?.handNumber, session.match, showDemo])

  function open(next: Modal, opener?: HTMLElement) { controller.setBlocked(true); setModal({ ...next, opener }) }
  function close() { setModal(null); controller.setBlocked(false) }
  function start() { controller.start(); close() }
  function submitBid(tricks: number) {
    if (controller.bid(tricks)) document.getElementById('hand-heading')?.focus()
  }
  function advanceComputer() {
    if (!controller.stepComputer()) return
    const next = controller.getSnapshot().game
    if (next?.turn === 'south') {
      document.getElementById(next.phase === 'bidding' ? 'human-bid' : 'hand-heading')?.focus()
    }
  }
  function reviewHand() {
    document.getElementById('hand-heading')?.focus()
    if (game) announce(`Your hand has ${game.hands.south.length} cards. ${game.hands.south.map(getCardName).join('; ')}.`)
  }
  const availability = game && modal?.kind === 'card' ? cardAvailability(game, modal.card) : null

  if (showDemo) return <div><Button onClick={() => setShowDemo(false)}>Back to game lobby</Button><p>Original accessibility prototype: a fixed, single-trick demonstration with sample scores. Return to the lobby for a complete game.</p><Suspense fallback={<p>Loading practice demo…</p>}><DemoApp /></Suspense></div>

  return <div className={`game-app mode-${mode}`}>
    <div inert={modal !== null} aria-hidden={modal ? true : undefined}>
      <a className="skip-link" href="#game-main">Skip to game</a>
      <header className="game-header">
        <div><span className="brand-mark" aria-hidden="true">♠</span><strong>INCLUSIVE SPADES</strong><span className="mode-badge">{modeNames[mode]}</span></div>
        <nav aria-label="Game tools"><Button secondary onClick={event => open({ kind: 'accessibility' }, event.currentTarget)}>Accessibility</Button><Button secondary onClick={event => open({ kind: 'rules' }, event.currentTarget)}>Rules and help</Button></nav>
      </header>
      <main id="game-main" className="game-main" tabIndex={-1}>
        <h1 ref={heading} data-stage-heading tabIndex={-1}>{!game ? 'Your table. Your way.' : game.phase === 'game-over' ? `${teamName[game.winner!]} wins the game!` : game.phase === 'hand-complete' ? `Hand ${game.handNumber} complete` : `Hand ${game.handNumber} · ${game.phase === 'bidding' ? 'Bidding' : 'Play'}`}</h1>
        {!game ? <>
          <p className="game-intro">One game, three accessible ways to play. Team up with Maya against Sam and Theo in partnership Spades.</p>
          <ModeChooser mode={mode} onMode={setMode} prefix="lobby" />
          <section className="ui-panel" aria-labelledby="welcome-rules"><h2 id="welcome-rules">Meet your partnership</h2>
            <p>You sit South. <strong>Maya at North is your computer teammate.</strong> Sam at East and Theo at West are the opposing team.</p>
            <p>Inspect your 13 cards, bid tricks, follow suit, and use spades as trump. Meet your team’s contract and manage bags. The higher-scoring team at 500 or more wins after a hand; ties continue.</p>
            <p>Bid 1–13. Nil and blind nil are not supported. Change modes at any time without losing progress. This game stays in this browser tab; refreshing starts over.</p>
          </section>
          <div className="game-actions"><Button onClick={start}>Start Game</Button><Button secondary onClick={() => setShowDemo(true)}>Practice accessibility demo</Button></div>
        </> : <>
          <section className="turn-banner" aria-label="Current turn"><p>{describeTurn(game)}</p>
            <p>{session.paused ? 'Computer activity paused.' : session.pace === 'manual' ? 'Manual pacing: use Continue computer turn for each computer action.' : 'Computer turns advance automatically. Pause to review at your own pace.'}</p>
          </section>
          <div className="game-tools" role="group" aria-label="Review and pacing controls">
            <Button secondary onClick={() => controller.setPaused(!session.paused)}>{session.paused ? 'Resume computers' : 'Pause computers'}</Button>
            {session.pace === 'manual' && <Button disabled={session.paused || !game.turn || game.turn === 'south'} onClick={advanceComputer}>Continue computer turn</Button>}
            <Button secondary onClick={event => open({ kind: 'review' }, event.currentTarget)}>Review game state</Button>
            {(game.phase === 'bidding' || game.phase === 'playing') && <Button secondary onClick={reviewHand}>Review hand</Button>}
            <Button secondary onClick={repeat}>Repeat last message</Button>
            <Button secondary onClick={event => open({ kind: 'restart' }, event.currentTarget)}>New game</Button>
          </div>
          {session.error && <p className="game-error" role="alert">{session.error}</p>}
          <GameView key={session.match} game={game} mode={mode} onBid={submitBid} onCard={(card, source) => open({ kind: 'card', card }, source)} onNext={controller.nextHand} onNew={start} />
        </>}
      </main>
    </div>
    {modal && <Dialog title={modal.kind === 'accessibility' ? 'Accessibility' : modal.kind === 'rules' ? 'Rules and help' : modal.kind === 'review' ? 'Game state review' : modal.kind === 'restart' ? 'Start a new game?' : availability?.playable ? 'Confirm your play' : 'Inspect card'} description={modal.kind === 'card' ? `${getCardName(modal.card)}. ${availability?.reason ?? ''}` : undefined} restoreFocusTo={modal.opener} onClose={close}>
      {modal.kind === 'accessibility' && <>
        <p>All modes share the same game, cards, history, and decisions. Changing presentation preserves your progress.</p>
        <ModeChooser mode={mode} onMode={setMode} prefix="settings" />
        <label htmlFor="computer-pace">Computer pacing</label>
        <select id="computer-pace" value={session.pace} onChange={event => controller.setPace(event.target.value as Pace)}>
          <option value="quick">Quick · 0.35 seconds</option><option value="normal">Normal · 1 second</option><option value="relaxed">Relaxed · 2 seconds</option><option value="manual">Manual · advance each computer turn</option>
        </select>
        <p>Manual pacing is useful for reading announcements and reviewing cards without a time limit. Motion respects your system’s reduced-motion preference.</p>
      </>}
      {modal.kind === 'rules' && <Rules />}
      {modal.kind === 'review' && game && <>
        <p>{describeGame(game)}</p>
        <h3>Player bids and tricks</h3>
        <ul>{PLAYERS.map(player => <li key={player.id}>{player.name} ({player.id}): {game.bids[player.id] ? `bid ${game.bids[player.id]!.tricks}` : 'not yet bid'}; {game.tricksWon[player.id]} tricks.</li>)}</ul>
        <h3>Current trick in play order</h3>
        {game.currentTrick?.plays.length ? <ol>{game.currentTrick.plays.map(play => <li key={play.player}>{playerName[play.player]}: {getCardName(play.card)}</li>)}</ol> : <p>No cards in the current trick.</p>}
        <p>Your hand: {game.hands.south.map(getCardName).join('; ') || 'No cards remaining'}.</p>
        <Button secondary onClick={() => announce(describeGame(game))}>Repeat game state</Button>
      </>}
      {modal.kind === 'restart' && <><p>Starting a new game replaces the current hands, scores, and history. Cancel by closing this dialog.</p><Button onClick={start}>Confirm new game</Button></>}
      {modal.kind === 'card' && <>
        {availability?.playable && <div className="game-actions"><Button onClick={() => { if (controller.play(modal.card)) close() }}>Play card</Button><Button secondary onClick={close}>Cancel selection</Button></div>}
        <span className="sr-only">Card identity: {cardId(modal.card)}</span>
      </>}
    </Dialog>}
    <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{message}</div>
  </div>
}
