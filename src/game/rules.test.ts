import { describe, expect, it } from 'vitest'
import { legalCards, playError, resolveTrick, winningPlay } from './rules'
import type { Card, TrickPlay } from './models'

const club: Card = { rank: '2', suit: 'clubs' }
const heart: Card = { rank: 'A', suit: 'hearts' }
const spade: Card = { rank: '3', suit: 'spades' }

describe('legal cards', () => {
  it('requires following suit even when a trump is held', () => {
    expect(legalCards([club, heart, spade], 'clubs', false)).toEqual([club])
    expect(playError([club, spade], spade, 'clubs', true)).toBe('must-follow-suit')
  })
  it('allows any discard or trump when void in the led suit', () => {
    expect(legalCards([heart, spade], 'clubs', false)).toEqual([heart, spade])
  })
  it('prevents leading unbroken spades unless only spades remain', () => {
    expect(playError([club, spade], spade, null, false)).toBe('spades-not-broken')
    expect(legalCards([club, heart, spade], null, false)).toEqual([club, heart])
    expect(legalCards([spade], null, false)).toEqual([spade])
    expect(legalCards([club, spade], null, true)).toEqual([club, spade])
  })
  it('rejects cards absent from the hand and returns no cards for an empty hand', () => {
    expect(playError([club], heart, null, true)).toBe('card-not-held')
    expect(legalCards([], null, true)).toEqual([])
  })
})

describe('trick resolution', () => {
  const base: TrickPlay[] = [
    { player: 'north', card: { rank: '2', suit: 'clubs' } },
    { player: 'east', card: { rank: 'A', suit: 'hearts' } },
    { player: 'south', card: { rank: 'K', suit: 'clubs' } },
    { player: 'west', card: { rank: 'Q', suit: 'diamonds' } },
  ]
  it('awards the highest led-suit card, ignoring higher off-suit cards', () => {
    expect(resolveTrick(base)).toBe('south')
  })
  it('awards even a low trump over the ace of the led suit', () => {
    expect(resolveTrick([
      { player: 'north', card: { rank: 'A', suit: 'clubs' } },
      { player: 'east', card: { rank: '2', suit: 'spades' } },
      ...base.slice(2),
    ])).toBe('east')
  })
  it('awards the highest trump including when spades are led', () => {
    expect(resolveTrick(base.map((play, i) => ({ ...play, card: { rank: ['2', 'A', 'K', 'Q'][i] as Card['rank'], suit: 'spades' } })))).toBe('east')
    expect(resolveTrick([base[0], { ...base[1], card: spade }, base[2], { ...base[3], card: { rank: 'K', suit: 'spades' } }])).toBe('west')
  })
  it('can inspect a partial trick but only resolves four distinct seats', () => {
    expect(winningPlay(base.slice(0, 2))).toBe(base[0])
    expect(() => winningPlay([])).toThrow()
    expect(() => resolveTrick(base.slice(0, 3))).toThrow()
    expect(() => resolveTrick([...base.slice(0, 3), base[0]])).toThrow()
  })
})
