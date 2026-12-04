import { RANKS, SUITS, nextPlayer } from './models'
import type { Card, CardId, Hands, PlayerId, RandomSource } from './models'

export function cardId(card: Card): CardId { return `${card.suit}-${card.rank}` }
export function rankValue(card: Card): number { return RANKS.indexOf(card.rank) + 2 }
export function sameCard(a: Card, b: Card): boolean { return a.rank === b.rank && a.suit === b.suit }
export function getCardName(card: Card): string {
  const names: Partial<Record<Card['rank'], string>> = { A: 'Ace', K: 'King', Q: 'Queen', J: 'Jack' }
  return `${names[card.rank] ?? card.rank} of ${card.suit}`
}

export function createDeck(): Card[] {
  return SUITS.flatMap(suit => RANKS.map(rank => ({ suit, rank })))
}

/** Fisher–Yates. The source must return a finite number in [0, 1). */
export function shuffleDeck(deck: readonly Card[], random: RandomSource = Math.random): Card[] {
  const shuffled = deck.map(card => ({ ...card }))
  for (let i = shuffled.length - 1; i > 0; i--) {
    const value = random()
    if (!Number.isFinite(value) || value < 0 || value >= 1) {
      throw new RangeError('Random source must return a number in [0, 1).')
    }
    const j = Math.floor(value * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  return shuffled
}

/** Deal one card clockwise at a time, starting left of the dealer. */
export function dealDeck(deck: readonly Card[], dealer: PlayerId): Hands {
  if (deck.length !== 52 || new Set(deck.map(cardId)).size !== 52 ||
      deck.some(card => !SUITS.includes(card.suit) || !RANKS.includes(card.rank))) {
    throw new RangeError('Deal requires all 52 unique standard cards.')
  }
  const hands: Record<PlayerId, Card[]> = { north: [], east: [], south: [], west: [] }
  let seat = nextPlayer(dealer)
  for (const card of deck) {
    hands[seat].push({ ...card })
    seat = nextPlayer(seat)
  }
  return hands
}
