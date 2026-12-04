import { describe, expect, it } from 'vitest'
import { applyAction, createGame } from './engine'
import { cardId } from './cards'
import { getPlayerView, chooseComputerAction } from './computer'
import { SEATS, nextPlayer } from './models'
import type { Card, GameAction, GameState, PlayerId } from './models'
import { GameRuleError, legalCards } from './rules'
import { bidAll, computerStep, deepFreeze, finishHand, playingGame, seededRandom } from './testHelpers'

function expectRuleError(state: GameState, action: GameAction, code: string) {
  const before = structuredClone(state)
  try {
    applyAction(deepFreeze(state), action)
    throw new Error('Expected a rule error')
  } catch (error) {
    expect(error).toBeInstanceOf(GameRuleError)
    expect((error as GameRuleError).code).toBe(code)
  }
  expect(state).toEqual(before)
}

function expectConservation(state: GameState) {
  // History repeats facts; count physical cards only in their current locations.
  const cards = [
    ...Object.values(state.hands).flat(),
    ...(state.currentTrick?.plays.map(play => play.card) ?? []),
    ...state.completedTricks.flatMap(trick => trick.plays.map(play => play.card)),
  ]
  expect(cards).toHaveLength(52)
  expect(new Set(cards.map(cardId)).size).toBe(52)
}

describe('session lifecycle and bidding', () => {
  it('starts with a clean deal, correct teams, and left-of-dealer first bidder', () => {
    const state = createGame({ random: seededRandom(1) })
    expect(state).toMatchObject({ phase: 'bidding', handNumber: 1, dealer: 'north', turn: 'east', bids: {}, winner: null, spadesBroken: false })
    expect(state.history).toEqual([{ type: 'hand-started', hand: 1, dealer: 'north', leader: 'east' }])
    expectConservation(state)
  })
  it.each(SEATS)('bids clockwise and leads left of dealer %s after all bids', dealer => {
    let state = createGame({ dealer })
    let player = nextPlayer(dealer)
    for (let i = 0; i < 4; i++) {
      expect(state.turn).toBe(player)
      state = applyAction(deepFreeze(state), { type: 'bid', player, tricks: i + 1 })
      player = nextPlayer(player)
    }
    expect(state.phase).toBe('playing')
    expect(state.turn).toBe(nextPlayer(dealer))
    expect(state.currentTrick).toEqual({ number: 1, leader: state.turn, plays: [] })
    expect(Object.values(state.bids).map(bid => bid.tricks)).toEqual([1, 2, 3, 4])
  })
  it.each([0, -1, 14, 1.5, NaN, Infinity])('rejects unsupported/invalid bid %s', tricks => {
    expectRuleError(createGame(), { type: 'bid', player: 'east', tricks }, 'invalid-bid')
  })
  it('accepts individual bids up to thirteen even if the partnership overbids', () => {
    const state = bidAll(createGame(), 13)
    expect(state.phase).toBe('playing')
  })
  it('rejects wrong turns, duplicate bids, and actions in the wrong phase', () => {
    let state = createGame()
    expectRuleError(state, { type: 'bid', player: 'north', tricks: 3 }, 'out-of-turn')
    expectRuleError(state, { type: 'play', player: 'east', card: state.hands.east[0] }, 'wrong-phase')
    expectRuleError(state, { type: 'next-hand' }, 'wrong-phase')
    state = applyAction(state, { type: 'bid', player: 'east', tricks: 3 })
    expectRuleError(state, { type: 'bid', player: 'east', tricks: 3 }, 'out-of-turn')
    state = bidAll(createGame())
    expectRuleError(state, { type: 'bid', player: 'east', tricks: 3 }, 'wrong-phase')
    expectRuleError(state, { type: 'dance' } as unknown as GameAction, 'invalid-action')
  })
})

describe('validated play transitions', () => {
  it('removes the card once, preserves old state, and moves clockwise', () => {
    const state = deepFreeze(playingGame())
    const card = legalCards(state.hands.east, null, false)[0]
    const next = applyAction(state, { type: 'play', player: 'east', card })
    expect(state.hands.east).toHaveLength(13)
    expect(next.hands.east).toHaveLength(12)
    expect(next.hands.east.some(held => cardId(held) === cardId(card))).toBe(false)
    expect(next.turn).toBe('south')
    expect(next.currentTrick?.plays).toEqual([{ player: 'east', card }])
    expectConservation(next)
  })
  it('rejects another seat, a card not held, and premature hand advancement', () => {
    const state = playingGame()
    expectRuleError(state, { type: 'play', player: 'south', card: state.hands.south[0] }, 'out-of-turn')
    expectRuleError(state, { type: 'play', player: 'east', card: state.hands.south[0] }, 'card-not-held')
    expectRuleError(state, { type: 'next-hand' }, 'wrong-phase')
  })
  it('rejects an unbroken spade lead and a revoke through the action boundary', () => {
    let state = playingGame(23)
    const spade = state.hands.east.find(card => card.suit === 'spades')!
    expect(spade).toBeDefined()
    expectRuleError(state, { type: 'play', player: 'east', card: spade }, 'spades-not-broken')
    // Find a shared suit to exercise the following player's actual dealt hand.
    const lead = state.hands.east.find(card => card.suit !== 'spades' && state.hands.south.some(other => other.suit === card.suit))!
    state = applyAction(state, { type: 'play', player: 'east', card: lead })
    const revoke = state.hands.south.find(card => card.suit !== lead.suit)!
    expectRuleError(state, { type: 'play', player: 'south', card: revoke }, 'must-follow-suit')
  })
  it('resolves exactly four plays and gives the winner the next lead', () => {
    let state = playingGame()
    for (let i = 0; i < 3; i++) {
      state = computerStep(state)
      expect(state.completedTricks).toHaveLength(0)
    }
    state = computerStep(state)
    const winner = state.completedTricks[0].winner
    expect(state.completedTricks[0].plays).toHaveLength(4)
    expect(state.turn).toBe(winner)
    expect(state.tricksWon[winner]).toBe(1)
    expect(state.currentTrick).toEqual({ number: 2, leader: winner, plays: [] })
    expectConservation(state)
  })
  it('breaks spades once, persists that flag, and permits subsequent leads', () => {
    let state = playingGame(9)
    let sawSpade = false
    while (state.phase === 'playing') {
      state = computerStep(state)
      sawSpade ||= state.spadesBroken
      if (sawSpade) expect(state.spadesBroken).toBe(true)
    }
    expect(sawSpade).toBe(true)
    expect(state.history.filter(event => event.type === 'spades-broken')).toHaveLength(1)
  })
  it('allows an all-spades first lead and permits a void player to discard', () => {
    const base = playingGame()
    const allCards = Object.values(base.hands).flat()
    const suitHand = (suit: Card['suit']) => allCards.filter(card => card.suit === suit)
    let state: GameState = {
      ...base,
      hands: { east: suitHand('spades'), south: suitHand('clubs'), west: suitHand('diamonds'), north: suitHand('hearts') },
    }
    state = applyAction(state, { type: 'play', player: 'east', card: state.hands.east[0] })
    expect(state.spadesBroken).toBe(true)
    state = applyAction(state, { type: 'play', player: 'south', card: state.hands.south[0] })
    expect(state.currentTrick?.plays).toHaveLength(2)
    expectConservation(state)
  })
})

describe('hand completion and score boundaries', () => {
  it('completes thirteen tricks and scores each team once with an inspectable breakdown', () => {
    const state = finishHand(playingGame())
    expect(state.phase).toBe('hand-complete')
    expect(Object.values(state.hands).flat()).toHaveLength(0)
    expect(state.completedTricks).toHaveLength(13)
    expect(state.completedTricks.map(trick => trick.number)).toEqual(Array.from({ length: 13 }, (_, i) => i + 1))
    expect(Object.values(state.tricksWon).reduce((a, b) => a + b)).toBe(13)
    expect(state.turn).toBeNull()
    expect(state.currentTrick).toBeNull()
    expect(state.completedHands).toHaveLength(1)
    const summary = state.completedHands[0]
    for (const team of ['human', 'opponents'] as const) {
      const tricks = team === 'human' ? state.tricksWon.north + state.tricksWon.south : state.tricksWon.east + state.tricksWon.west
      const delta = tricks >= 6 ? 60 + tricks - 6 : -60
      expect(summary.scores[team]).toMatchObject({ contract: 6, tricks, delta, total: { points: delta } })
      expect(state.scores[team]).toEqual(summary.scores[team].total)
    }
    expect(state.history.filter(event => event.type === 'card-played')).toHaveLength(52)
    expect(state.history.filter(event => event.type === 'hand-scored')).toHaveLength(1)
    expectRuleError(state, { type: 'play', player: 'east', card: { rank: 'A', suit: 'spades' } }, 'wrong-phase')
    expectConservation(state)
  })
  it('rotates the dealer, redeals, resets per-hand state, and retains scores/history', () => {
    const previous = deepFreeze(finishHand(playingGame()))
    const next = applyAction(previous, { type: 'next-hand' }, seededRandom(87))
    expect(next).toMatchObject({ phase: 'bidding', dealer: 'east', turn: 'south', handNumber: 2, bids: {}, spadesBroken: false, currentTrick: null, completedTricks: [] })
    expect(next.tricksWon).toEqual({ north: 0, east: 0, south: 0, west: 0 })
    expect(next.scores).toEqual(previous.scores)
    expect(next.completedHands).toEqual(previous.completedHands)
    expect(next.history.slice(0, -1)).toEqual(previous.history)
    for (const hand of Object.values(next.hands)) expect(hand).toHaveLength(13)
    expectConservation(next)
  })
  it('only declares a winner after the final trick and after bag penalties', () => {
    let state = playingGame()
    state = { ...state, scores: { human: { points: 1000, bags: 0 }, opponents: { points: 0, bags: 0 } } }
    for (let i = 0; i < 51; i++) state = computerStep(state)
    expect(state.winner).toBeNull()
    expect(state.phase).toBe('playing')
    state = computerStep(state)
    expect(state.phase).toBe('game-over')
    expect(state.winner).toBe('human')
    expect(state.history.at(-1)).toMatchObject({ type: 'game-completed', winner: 'human' })
    expectRuleError(state, { type: 'next-hand' }, 'wrong-phase')
    expectRuleError(state, { type: 'bid', player: 'east', tricks: 1 }, 'wrong-phase')
  })
  it('continues a tied game at or above 500, and selects the higher team if both pass 500', () => {
    let state = playingGame()
    for (let i = 0; i < 51; i++) state = computerStep(state)
    const baseline = computerStep(state)
    const humanDelta = baseline.scores.human.points
    const opponentDelta = baseline.scores.opponents.points
    const withFinal = (human: number, opponents: number) => computerStep({
      ...state, scores: { human: { points: human - humanDelta, bags: 0 }, opponents: { points: opponents - opponentDelta, bags: 0 } },
    })
    const tied = withFinal(500, 500)
    expect(tied.phase).toBe('hand-complete')
    expect(tied.winner).toBeNull()
    expect(applyAction(tied, { type: 'next-hand' }).phase).toBe('bidding')
    expect(withFinal(510, 520).winner).toBe('opponents')
    // Start above the target, but a tenth bag drops the team below it.
    const bagState: GameState = {
      ...state,
      bids: Object.fromEntries(SEATS.map(player => [player, { player, tricks: 1 }])),
      scores: { human: { points: 490, bags: 9 }, opponents: { points: 490, bags: 9 } },
    }
    const penalized = computerStep(bagState)
    for (const team of ['human', 'opponents'] as const) {
      if (penalized.completedHands[0].scores[team].bagPenalty > 0) expect(penalized.scores[team].points).toBeLessThan(500)
    }
  })
})

describe('complete games with computer actions through the human validation boundary', () => {
  it.each([1, 7, 42, 123, 2026])('preserves every card and finishes a seeded game (%s)', seed => {
    const random = seededRandom(seed)
    let state = createGame({ random })
    let actions = 0
    while (state.phase !== 'game-over' && actions++ < 11200) {
      if (state.phase === 'hand-complete') {
        state = applyAction(state, { type: 'next-hand' }, random)
      } else {
        const before = deepFreeze(state)
        const actor = state.turn as PlayerId
        const action = chooseComputerAction(getPlayerView(state, actor))!
        expect(action.player).toBe(actor)
        if (action.type === 'play') {
          expect(legalCards(state.hands[actor], state.currentTrick?.plays[0]?.card.suit ?? null, state.spadesBroken)).toContainEqual(action.card)
        }
        state = applyAction(before, action)
      }
      expectConservation(state)
    }
    expect(state.phase).toBe('game-over')
    expect(state.completedHands.length).toBeGreaterThan(1)
    const winner = state.winner!
    expect(state.scores[winner].points).toBeGreaterThanOrEqual(500)
    expect(state.scores[winner].points).toBeGreaterThan(state.scores[winner === 'human' ? 'opponents' : 'human'].points)
    expect(state.completedHands.every(hand => hand.tricks.length === 13)).toBe(true)
  })
})
