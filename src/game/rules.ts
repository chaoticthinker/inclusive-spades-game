import { rankValue, sameCard } from './cards'
import { SEATS } from './models'
import type { Card, PlayerId, Suit, TrickPlay } from './models'

export type RuleErrorCode = 'wrong-phase' | 'out-of-turn' | 'invalid-bid' |
  'card-not-held' | 'must-follow-suit' | 'spades-not-broken' | 'invalid-action'

export class GameRuleError extends Error {
  readonly code: RuleErrorCode
  constructor(code: RuleErrorCode, message: string) {
    super(message)
    this.name = 'GameRuleError'
    this.code = code
  }
}

export function playError(
  hand: readonly Card[], card: Card, leadSuit: Suit | null, spadesBroken: boolean,
): RuleErrorCode | null {
  if (!hand.some(held => sameCard(held, card))) return 'card-not-held'
  if (leadSuit && card.suit !== leadSuit && hand.some(held => held.suit === leadSuit)) {
    return 'must-follow-suit'
  }
  if (!leadSuit && card.suit === 'spades' && !spadesBroken &&
      hand.some(held => held.suit !== 'spades')) return 'spades-not-broken'
  return null
}

export function legalCards(hand: readonly Card[], leadSuit: Suit | null, spadesBroken: boolean): readonly Card[] {
  return hand.filter(card => playError(hand, card, leadSuit, spadesBroken) === null)
}

/** An off-suit non-trump can never beat a card in the led suit. */
export function winningPlay(plays: readonly TrickPlay[]): TrickPlay {
  if (plays.length === 0) throw new RangeError('A trick must contain a play.')
  const lead = plays[0].card.suit
  const strength = (card: Card) =>
    (card.suit === 'spades' ? 200 : card.suit === lead ? 100 : 0) + rankValue(card)
  return plays.reduce((winner, play) => strength(play.card) > strength(winner.card) ? play : winner)
}

export function resolveTrick(plays: readonly TrickPlay[]): PlayerId {
  if (plays.length !== 4 || new Set(plays.map(play => play.player)).size !== 4 ||
      plays.some(play => !SEATS.includes(play.player))) {
    throw new RangeError('A completed trick requires one play from each of four seats.')
  }
  return winningPlay(plays).player
}
