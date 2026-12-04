/** Domain-only models. No React, browser, timers, or presentation dependencies. */
export const SUITS = ['clubs', 'diamonds', 'hearts', 'spades'] as const
export const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'] as const
export const SEATS = ['north', 'east', 'south', 'west'] as const
export const TEAM_IDS = ['human', 'opponents'] as const

export type Suit = typeof SUITS[number]
export type Rank = typeof RANKS[number]
export type PlayerId = typeof SEATS[number]
export type TeamId = typeof TEAM_IDS[number]
export type CardId = `${Suit}-${Rank}`
export type GamePhase = 'bidding' | 'playing' | 'hand-complete' | 'game-over'

export interface Card { readonly rank: Rank; readonly suit: Suit }
export interface Player {
  readonly id: PlayerId
  readonly name: string
  readonly team: TeamId
  readonly controller: 'human' | 'computer'
}
export interface Team {
  readonly id: TeamId
  readonly players: readonly [PlayerId, PlayerId]
}
export interface Bid { readonly player: PlayerId; readonly tricks: number }
export type Bids = Readonly<Partial<Record<PlayerId, Bid>>>
export type Hands = Readonly<Record<PlayerId, readonly Card[]>>
export type TrickCounts = Readonly<Record<PlayerId, number>>
export interface TrickPlay { readonly player: PlayerId; readonly card: Card }
export interface Trick {
  readonly number: number
  readonly leader: PlayerId
  readonly plays: readonly TrickPlay[]
}
export interface CompletedTrick extends Trick { readonly winner: PlayerId }
export interface Score { readonly points: number; readonly bags: number }
export type Scores = Readonly<Record<TeamId, Score>>
export interface HandScore {
  readonly contract: number
  readonly tricks: number
  readonly made: boolean
  readonly overtricks: number
  readonly contractPoints: number
  readonly bagPenalty: number
  readonly delta: number
  readonly total: Score
}
export interface HandSummary {
  readonly number: number
  readonly dealer: PlayerId
  readonly bids: Bids
  readonly tricks: readonly CompletedTrick[]
  readonly scores: Readonly<Record<TeamId, HandScore>>
}

export type HistoryEvent = { readonly hand: number } & (
  | { readonly type: 'hand-started'; readonly dealer: PlayerId; readonly leader: PlayerId }
  | { readonly type: 'bid-placed'; readonly bid: Bid }
  | { readonly type: 'card-played'; readonly trick: number; readonly play: TrickPlay }
  | { readonly type: 'spades-broken'; readonly player: PlayerId }
  | { readonly type: 'trick-completed'; readonly trick: CompletedTrick }
  | { readonly type: 'hand-scored'; readonly summary: HandSummary }
  | { readonly type: 'game-completed'; readonly winner: TeamId }
)

export interface GameState {
  readonly phase: GamePhase
  readonly handNumber: number
  readonly dealer: PlayerId
  readonly turn: PlayerId | null
  readonly hands: Hands
  readonly bids: Bids
  readonly spadesBroken: boolean
  readonly currentTrick: Trick | null
  readonly completedTricks: readonly CompletedTrick[]
  readonly tricksWon: TrickCounts
  readonly scores: Scores
  readonly completedHands: readonly HandSummary[]
  readonly history: readonly HistoryEvent[]
  readonly winner: TeamId | null
}

export type PlayerAction =
  | { readonly type: 'bid'; readonly player: PlayerId; readonly tricks: number }
  | { readonly type: 'play'; readonly player: PlayerId; readonly card: Card }
export type GameAction = PlayerAction | { readonly type: 'next-hand' }
export type RandomSource = () => number

export const PLAYERS: readonly Player[] = [
  { id: 'north', name: 'Maya', team: 'human', controller: 'computer' },
  { id: 'east', name: 'Sam', team: 'opponents', controller: 'computer' },
  { id: 'south', name: 'You', team: 'human', controller: 'human' },
  { id: 'west', name: 'Theo', team: 'opponents', controller: 'computer' },
]
export const TEAMS: readonly Team[] = [
  { id: 'human', players: ['south', 'north'] },
  { id: 'opponents', players: ['east', 'west'] },
]

export function nextPlayer(player: PlayerId): PlayerId {
  return SEATS[(SEATS.indexOf(player) + 1) % 4]
}
export function teamOf(player: PlayerId): TeamId {
  return player === 'south' || player === 'north' ? 'human' : 'opponents'
}
