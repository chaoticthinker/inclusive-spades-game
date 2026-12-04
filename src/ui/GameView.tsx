import { useState } from 'react'
import { cardId, getCardName, PLAYERS, RANKS, SUITS, winningPlay } from '../game'
import type { Card, GameState } from '../game'
import { cardAvailability, describeEvent, describeTurn, playerName, teamName } from '../session/presentation'
import type { InformationMode } from '../session/presentation'
import { Button, Panel } from './Primitives'

export function Rules() {
  return <div className="rules-copy">
    <p>You sit South. <strong>Maya, the North computer, is your teammate.</strong> Sam (East) and Theo (West) are the opposing partnership.</p>
    <ol>
      <li>Each player receives 13 cards. Bidding and play go clockwise: North, East, South, West. The player left of the dealer bids and leads first.</li>
      <li>Bid how many tricks you expect to win, from 1 to 13. Your bid and Maya’s form your team’s contract. Nil and blind nil are not supported.</li>
      <li>Follow the leading suit if you can. When you cannot, play any card. Spades are trump; the highest spade wins, or the highest card of the leading suit if no spades are played.</li>
      <li>Do not lead spades before they are broken unless your entire hand is spades. A trick winner leads next.</li>
      <li>Make the contract to score 10 points per bid trick plus 1 per overtrick. Miss it and lose 10 points per bid trick. Overtricks are bags: every 10 bags costs 100 points, keeping excess bags.</li>
      <li>After 13 tricks, review the hand’s score. At 500 or more, the team with the higher score wins. Continue if tied.</li>
    </ol>
    <p>Tab moves between controls; Enter or Space activates buttons. Every remaining card can be inspected. Select a playable card to confirm or cancel. Escape closes dialogs. No character-only shortcuts are required.</p>
    <p>Accessibility settings change the presentation without restarting the game. Choose manual computer pacing to advance one computer action at a time. Rules, Accessibility, and review dialogs pause computer activity while open.</p>
  </div>
}

function Scoreboard({ game }: { game: GameState }) {
  return <Panel title="Scoreboard" id="scoreboard-heading">
    <p>Target: 500 points · Hand {game.handNumber} · Dealer: {playerName[game.dealer]}</p>
    <div className="scoreboard-grid">
      {(['human', 'opponents'] as const).map(team => {
        const seats = team === 'human' ? ['south', 'north'] as const : ['east', 'west'] as const
        const bids = seats.map(seat => game.bids[seat]?.tricks)
        const contract = bids.every(bid => bid !== undefined) ? bids.reduce<number>((sum, bid) => sum + (bid ?? 0), 0) : null
        return <section className="score-team" key={team} aria-label={`${teamName[team]} scoreboard`}>
          <h3>{teamName[team]} <span>{team === 'human' ? 'You + Maya' : 'Sam + Theo'}</span></h3>
          <dl className="score-values">
            <div><dt>Points</dt><dd>{game.scores[team].points}</dd></div>
            <div><dt>Bags</dt><dd>{game.scores[team].bags} / 10</dd></div>
            <div><dt>Contract</dt><dd>{contract ?? 'Bidding'}</dd></div>
            <div><dt>Tricks</dt><dd>{seats.reduce((sum, seat) => sum + game.tricksWon[seat], 0)}</dd></div>
          </dl>
        </section>
      })}
    </div>
    <ul className="bid-roster" aria-label="Player bids">{PLAYERS.map(player => <li key={player.id}>
      {player.name}{player.id === 'north' ? ' (your teammate)' : ''}: {game.bids[player.id] ? `bid ${game.bids[player.id]!.tricks}` : 'not yet bid'} · {game.tricksWon[player.id]} tricks
    </li>)}</ul>
  </Panel>
}

function Table({ game, mode }: { game: GameState; mode: InformationMode }) {
  const trick = game.currentTrick
  const last = game.completedTricks.at(-1)
  return <Panel title={trick ? `Current trick · ${trick.number} of 13` : 'Table'} id="table-heading">
    <p><strong>{describeTurn(game)}</strong></p>
    <p>{trick?.plays[0] ? `Leading suit: ${trick.plays[0].card.suit}.` : 'No suit led yet.'} Spades: {game.spadesBroken ? 'broken' : 'not broken'}.</p>
    {mode === 'blind' ? <>
      <h3>Plays in order</h3>
      {trick?.plays.length ? <ol>{trick.plays.map(play => <li key={play.player}>{playerName[play.player]}: {getCardName(play.card)}</li>)}</ol> : <p>No cards in the current trick.</p>}
    </> : <div className="game-table" aria-label="Players at the table">
      {PLAYERS.map(player => {
        const card = trick?.plays.find(play => play.player === player.id)?.card
        return <section key={player.id} className={`game-seat seat-${player.id} ${game.turn === player.id ? 'active-seat' : ''}`} aria-label={`${player.name}, ${player.id}`}>
          <h3>{player.name} <small>{player.id}{player.id === 'north' ? ' · teammate' : ''}</small></h3>
          <p>{card ? getCardName(card) : game.turn === player.id ? 'Current turn' : 'Waiting'}</p>
        </section>
      })}
    </div>}
    {last && <details className="last-trick"><summary>Last trick: {playerName[last.winner]} won trick {last.number}</summary>
      <p>{getCardName(winningPlay(last.plays).card)} won.{last.number < 13 ? ` ${playerName[last.winner]} ${last.winner === 'south' ? 'lead' : 'leads'} next.` : ' This hand is complete.'}</p>
      <ol>{last.plays.map(play => <li key={play.player}>{playerName[play.player]}: {getCardName(play.card)}</li>)}</ol>
    </details>}
  </Panel>
}

function BidForm({ game, onBid }: { game: GameState; onBid: (tricks: number) => void }) {
  const [bid, setBid] = useState('3')
  return <Panel title="Bidding" id="bidding-heading">
    <p>Review your entire hand, then bid 1–13 tricks. Nil and blind nil are not supported.</p>
    <form onSubmit={event => { event.preventDefault(); onBid(Number(bid)) }}>
      <label htmlFor="human-bid">Your bid</label>
      <select id="human-bid" value={bid} onChange={event => setBid(event.target.value)}>{RANKS.map((_, i) => <option key={i + 1} value={i + 1}>{i + 1} {i === 0 ? 'trick' : 'tricks'}</option>)}</select>
      <Button type="submit" disabled={game.turn !== 'south'}>Place bid</Button>
    </form>
    <p>{game.turn === 'south' ? 'Your turn to bid.' : game.bids.south ? `You bid ${game.bids.south.tricks}. Waiting for the remaining bids.` : 'You may choose a bid now; submit it when it is your turn.'}</p>
  </Panel>
}

function Hand({ game, onCard }: { game: GameState; onCard: (card: Card, source: HTMLButtonElement) => void }) {
  return <section className="ui-panel hand-panel" aria-labelledby="hand-heading">
    <h2 id="hand-heading" tabIndex={-1} data-hand-heading>Your hand · {game.hands.south.length} cards</h2>
    <p>All your remaining cards are available to inspect. Playable cards require confirmation; inspecting other cards does not play them.</p>
    {SUITS.map(suit => {
      const cards = game.hands.south.filter(card => card.suit === suit).toSorted((a, b) => RANKS.indexOf(a.rank) - RANKS.indexOf(b.rank))
      return <section className="suit-group" key={suit} aria-labelledby={`suit-${suit}`}>
        <h3 id={`suit-${suit}`}>{suit} · {cards.length}</h3>
        {cards.length === 0 ? <p className="empty-suit">No {suit} remaining.</p> : <ul className="hand-grid">{cards.map(card => {
          const availability = cardAvailability(game, card)
          return <li key={cardId(card)}>
            <button type="button" className={`game-card ${availability.playable ? 'can-play' : 'inspect-only'}`} data-card-id={cardId(card)} data-playable={availability.playable} aria-label={`${getCardName(card)}, ${availability.playable ? 'select playable card' : 'inspect card'}`} aria-describedby={`reason-${cardId(card)}`} onClick={event => onCard(card, event.currentTarget)}>
              <span className="card-rank" aria-hidden="true">{card.rank} {{ clubs: '♣', diamonds: '♦', hearts: '♥', spades: '♠' }[suit]}</span>
              <strong>{getCardName(card)}</strong><span>{availability.playable ? 'Playable · select' : 'Inspect only'}</span>
            </button>
            <p className="card-reason" id={`reason-${cardId(card)}`}>{availability.reason}</p>
          </li>
        })}</ul>}
      </section>
    })}
  </section>
}

function HandSummary({ game, onNext, onNew }: { game: GameState; onNext: () => void; onNew: () => void }) {
  const hand = game.completedHands.at(-1)!
  return <Panel title={`Hand ${hand.number} results`} id="hand-results-heading">
    <p>All 13 tricks are complete.</p>
    {(['human', 'opponents'] as const).map(team => {
      const score = hand.scores[team]
      return <section key={team}><h3>{teamName[team]}: {score.made ? 'contract made' : 'contract missed'}</h3>
        <p>Bid {score.contract} · Took {score.tricks} tricks · {score.overtricks} overtricks.</p>
        <p>Contract: {score.contractPoints > 0 ? '+' : ''}{score.contractPoints} points. Overtricks: +{score.overtricks}. Bag penalty: −{score.bagPenalty}.</p>
        <p><strong>Change: {score.delta > 0 ? '+' : ''}{score.delta}. Total: {score.total.points} points · {score.total.bags} bags.</strong></p>
      </section>
    })}
    {game.phase === 'game-over' ? <Button onClick={onNew}>Start new game</Button> : <>
      <p>{game.scores.human.points === game.scores.opponents.points && game.scores.human.points >= 500 ? 'Scores are tied at the target. Play another hand.' : 'The dealer rotates clockwise for the next hand.'}</p>
      <Button onClick={onNext}>Start next hand</Button>
    </>}
  </Panel>
}

function History({ game }: { game: GameState }) {
  const [hand, setHand] = useState('latest')
  const number = hand === 'latest' ? game.handNumber : Number(hand)
  const events = game.history.filter(event => event.hand === number)
  const tricks = number === game.handNumber ? game.completedTricks : game.completedHands.find(summary => summary.number === number)?.tricks ?? []
  return <Panel title="History and review" id="history-heading">
    <label htmlFor="history-hand">Review hand</label>
    <select id="history-hand" value={hand} onChange={event => setHand(event.target.value)}>
      <option value="latest">Current hand ({game.handNumber})</option>
      {game.completedHands.map(summary => <option key={summary.number} value={summary.number}>Hand {summary.number}</option>)}
    </select>
    <details><summary>Trick history · Hand {number} · {tricks.length} completed</summary>
      {tricks.length === 0 ? <p>No completed tricks in this hand.</p> : <ol>{tricks.map(trick => <li key={trick.number}>
        <strong>Trick {trick.number}: {playerName[trick.winner]} wins with {getCardName(winningPlay(trick.plays).card)}.</strong>
        <ol>{trick.plays.map(play => <li key={play.player}>{playerName[play.player]}: {getCardName(play.card)}</li>)}</ol>
      </li>)}</ol>}
    </details>
    <details><summary>Game event history · Hand {number}</summary><ol aria-label="Game event history">{events.map((event, i) => <li key={i}>{describeEvent(event)}</li>)}</ol></details>
  </Panel>
}

export function GameView({ game, mode, onBid, onCard, onNext, onNew }: {
  game: GameState; mode: InformationMode; onBid: (tricks: number) => void;
  onCard: (card: Card, source: HTMLButtonElement) => void; onNext: () => void; onNew: () => void;
}) {
  return <>
    <Scoreboard game={game} />
    {(game.phase === 'hand-complete' || game.phase === 'game-over') && <HandSummary game={game} onNext={onNext} onNew={onNew} />}
    <div className="play-layout">
      <Table game={game} mode={mode} />
      {game.phase === 'bidding' && <BidForm game={game} onBid={onBid} />}
    </div>
    {(game.phase === 'bidding' || game.phase === 'playing') && <Hand game={game} onCard={onCard} />}
    <History game={game} />
  </>
}
