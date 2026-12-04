import { describe, expect, it } from 'vitest'
import { chooseBid, chooseComputerAction, getPlayerView } from './computer'
import { applyAction, createGame } from './engine'
import type { Card, GameState } from './models'
import { legalCards } from './rules'
import { playingGame, seededRandom } from './testHelpers'

describe('computer information boundary and strategy', () => {
  it('exposes only its own hand and public game information', () => {
    const state = createGame({ random: seededRandom(5) })
    const view = getPlayerView(state, 'east')
    expect(view.hand).toEqual(state.hands.east)
    expect(Object.keys(view).sort()).toEqual([
      'player', 'phase', 'turn', 'hand', 'bids', 'spadesBroken', 'currentTrick', 'completedTricks', 'tricksWon', 'scores',
    ].sort())
    expect(view).not.toHaveProperty('hands')
    expect(view).not.toHaveProperty('history')
    expect(view).not.toHaveProperty('deck')
    const hiddenChanged = { ...state, hands: { ...state.hands, north: state.hands.south, south: state.hands.north } }
    expect(getPlayerView(hiddenChanged, 'east')).toEqual(view)
    expect(chooseComputerAction(getPlayerView(hiddenChanged, 'east'))).toEqual(chooseComputerAction(view))
  })
  it('copies nested values so consumers cannot mutate the engine', () => {
    const state = playingGame()
    const view = getPlayerView(state, 'east')
    ;(view.hand as { rank: string; suit: string }[])[0].rank = 'A'
    expect(view.hand).not.toBe(state.hands.east)
    expect(view.hand[0]).not.toBe(state.hands.east[0])
    expect(view.bids.east).not.toBe(state.bids.east)
    expect(view.currentTrick).not.toBe(state.currentTrick)
    expect(view.scores.human).not.toBe(state.scores.human)
  })
  it('never bids nil and gives higher estimates to stronger hands', () => {
    expect(chooseBid([{ rank: '2', suit: 'clubs' }])).toBe(1)
    expect(chooseBid([{ rank: 'A', suit: 'clubs' }, { rank: 'A', suit: 'hearts' }, { rank: 'K', suit: 'spades' }])).toBeGreaterThan(1)
    const state = createGame()
    const action = chooseComputerAction(getPlayerView(state, 'east'))!
    expect(action.type).toBe('bid')
    expect(() => applyAction(state, action)).not.toThrow()
  })
  it('returns no action outside its turn or in a hand/game summary', () => {
    const state = createGame()
    expect(chooseComputerAction(getPlayerView(state, 'north'))).toBeNull()
    expect(chooseComputerAction({ ...getPlayerView(state, 'east'), phase: 'hand-complete' })).toBeNull()
    expect(chooseComputerAction({ ...getPlayerView(state, 'east'), phase: 'game-over' })).toBeNull()
  })
  it('uses only legal cards and the same validated action boundary', () => {
    const state = playingGame()
    const action = chooseComputerAction(getPlayerView(state, 'east'))!
    expect(action.type).toBe('play')
    if (action.type !== 'play') throw new Error('Expected play')
    expect(legalCards(state.hands.east, null, false)).toContainEqual(action.card)
    expect(() => applyAction(state, action)).not.toThrow()
  })
  it('avoids overtaking a winning teammate and spends the lowest sufficient winner against an opponent', () => {
    const base = playingGame()
    const hand: Card[] = [{ rank: '3', suit: 'clubs' }, { rank: 'K', suit: 'clubs' }, { rank: 'A', suit: 'clubs' }]
    const state: GameState = {
      ...base, turn: 'south', hands: { ...base.hands, south: hand },
      currentTrick: { number: 1, leader: 'north', plays: [
        { player: 'north', card: { rank: 'Q', suit: 'clubs' } },
        { player: 'east', card: { rank: '2', suit: 'clubs' } },
      ] },
    }
    expect(chooseComputerAction(getPlayerView(state, 'south'))).toMatchObject({ card: hand[0] })
    const opponentAhead: GameState = { ...state, currentTrick: { number: 1, leader: 'east', plays: [
      { player: 'east', card: { rank: 'Q', suit: 'clubs' } },
    ] } }
    expect(chooseComputerAction(getPlayerView(opponentAhead, 'south'))).toMatchObject({ card: hand[1] })
  })
})
