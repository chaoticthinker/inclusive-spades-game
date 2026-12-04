import { describe, expect, it } from 'vitest'
import { cardId, createDeck, dealDeck, getCardName, shuffleDeck } from './cards'
import { RANKS, SEATS, SUITS } from './models'
import type { Card } from './models'
import { deepFreeze, seededRandom } from './testHelpers'

describe('standard deck and deal', () => {
  it('contains exactly one of every rank and suit', () => {
    const deck = createDeck()
    expect(deck).toHaveLength(52)
    expect(new Set(deck.map(cardId)).size).toBe(52)
    for (const suit of SUITS) expect(deck.filter(card => card.suit === suit).map(card => card.rank)).toEqual(RANKS)
  })

  it('shuffles deterministically with injection and leaves input untouched', () => {
    const deck = deepFreeze(createDeck())
    const shuffled = shuffleDeck(deck, seededRandom(42))
    expect(shuffled).toEqual(shuffleDeck(deck, seededRandom(42)))
    expect(shuffled).not.toEqual(deck)
    expect(shuffled).not.toEqual(shuffleDeck(deck, seededRandom(43)))
    expect(shuffled.map(cardId).sort()).toEqual(deck.map(cardId).sort())
    expect(shuffled[0]).not.toBe(deck.find(card => cardId(card) === cardId(shuffled[0])))
  })

  it.each([0, 0.999999])('supports a random boundary value of %s', value => {
    expect(new Set(shuffleDeck(createDeck(), () => value).map(cardId)).size).toBe(52)
  })
  it.each([-1, 1, NaN, Infinity])('rejects invalid random values: %s', value => {
    expect(() => shuffleDeck(createDeck(), () => value)).toThrow(RangeError)
  })

  it.each(SEATS)('deals thirteen unique cards per seat with %s as dealer', dealer => {
    const deck = deepFreeze(createDeck())
    const hands = dealDeck(deck, dealer)
    for (const hand of Object.values(hands)) expect(hand).toHaveLength(13)
    expect(new Set(Object.values(hands).flat().map(cardId)).size).toBe(52)
    const first = SEATS[(SEATS.indexOf(dealer) + 1) % 4]
    expect(hands[first][0]).toEqual(deck[0])
    expect(hands[first][1]).toEqual(deck[4])
  })
  it('rejects missing, duplicate, or nonstandard cards', () => {
    expect(() => dealDeck(createDeck().slice(1), 'north')).toThrow()
    expect(() => dealDeck(Array<Card>(52).fill({ rank: 'A', suit: 'spades' }), 'north')).toThrow()
    const bad = createDeck()
    bad[0] = { rank: 'joker', suit: 'clubs' } as unknown as Card
    expect(() => dealDeck(bad, 'north')).toThrow()
  })
  it('provides unchanged readable card names for the existing UI', () => {
    expect(getCardName({ rank: 'Q', suit: 'clubs' })).toBe('Queen of clubs')
    expect(getCardName({ rank: '8', suit: 'hearts' })).toBe('8 of hearts')
  })
})
