import { rankValue } from './cards'
import { teamOf } from './models'
import type { Bids, Card, CompletedTrick, GamePhase, GameState, PlayerAction, PlayerId, Scores, Trick, TrickCounts } from './models'
import { legalCards, winningPlay } from './rules'

/** Explicit information boundary: no other hands, deck order, or private state. */
export interface PlayerView {
  readonly player: PlayerId
  readonly phase: GamePhase
  readonly turn: PlayerId | null
  readonly hand: readonly Card[]
  readonly bids: Bids
  readonly spadesBroken: boolean
  readonly currentTrick: Trick | null
  readonly completedTricks: readonly CompletedTrick[]
  readonly tricksWon: TrickCounts
  readonly scores: Scores
}

export function getPlayerView(state: GameState, player: PlayerId): PlayerView {
  // Copy public data too, so consumers cannot mutate the session through this view.
  return structuredClone({
    player, phase: state.phase, turn: state.turn, hand: state.hands[player], bids: state.bids,
    spadesBroken: state.spadesBroken, currentTrick: state.currentTrick,
    completedTricks: state.completedTricks, tricksWon: state.tricksWon, scores: state.scores,
  })
}

/** Conservative baseline. No nil bids; estimates high cards and trump length. */
export function chooseBid(hand: readonly Card[]): number {
  const spades = hand.filter(card => card.suit === 'spades').length
  const highCards = hand.reduce((sum, card) => sum +
    (card.rank === 'A' ? 1 : card.rank === 'K' ? 0.6 : card.rank === 'Q' ? 0.25 : 0), 0)
  return Math.max(1, Math.min(13, Math.round(highCards + Math.max(0, spades - 3) * 0.5)))
}

/** Returns an ordinary player action, never applies privileged state changes. */
export function chooseComputerAction(view: PlayerView): PlayerAction | null {
  if (view.turn !== view.player) return null
  if (view.phase === 'bidding') return { type: 'bid', player: view.player, tricks: chooseBid(view.hand) }
  if (view.phase !== 'playing' || !view.currentTrick) return null
  const plays = view.currentTrick.plays
  const legal = [...legalCards(view.hand, plays[0]?.card.suit ?? null, view.spadesBroken)]
  const cost = (card: Card) => (card.suit === 'spades' ? 20 : 0) + rankValue(card)
  legal.sort((a, b) => cost(a) - cost(b))
  if (legal.length === 0) return null
  const partnerWinning = plays.length > 0 && teamOf(winningPlay(plays).player) === teamOf(view.player)
  const teammates = teamOf(view.player) === 'human' ? ['north', 'south'] as const : ['east', 'west'] as const
  const contract = teammates.reduce((sum, seat) => sum + (view.bids[seat]?.tricks ?? 0), 0)
  const taken = teammates.reduce((sum, seat) => sum + view.tricksWon[seat], 0)
  const winners = legal.filter(card => winningPlay([...plays, { player: view.player, card }]).player === view.player)
  const card = plays.length > 0 && !partnerWinning && taken < contract && winners.length > 0 ? winners[0] : legal[0]
  return { type: 'play', player: view.player, card: { ...card } }
}
