import { applyAction, createGame } from './engine'
import { chooseComputerAction, getPlayerView } from './computer'
import type { GameState, RandomSource } from './models'

/** Seeded test source; production uses the default Math.random source. */
export function seededRandom(seed: number): RandomSource {
  let value = seed >>> 0
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0
    return value / 0x100000000
  }
}

export function bidAll(state: GameState, tricks = 3): GameState {
  for (let i = 0; i < 4; i++) {
    if (!state.turn) throw new Error('Missing bidder')
    state = applyAction(state, { type: 'bid', player: state.turn, tricks })
  }
  return state
}

export function playingGame(seed = 1): GameState {
  return bidAll(createGame({ random: seededRandom(seed) }))
}

export function computerStep(state: GameState): GameState {
  if (!state.turn) throw new Error('Missing turn')
  const action = chooseComputerAction(getPlayerView(state, state.turn))
  if (!action) throw new Error('Computer failed to choose an action')
  return applyAction(state, action)
}

export function finishHand(state: GameState): GameState {
  let actions = 0
  while (state.phase === 'playing' || state.phase === 'bidding') {
    if (++actions > 56) throw new Error('Hand did not terminate')
    state = computerStep(state)
  }
  return state
}

export function deepFreeze<T>(object: T): T {
  if (object !== null && typeof object === 'object' && !Object.isFrozen(object)) {
    Object.freeze(object)
    for (const value of Object.values(object)) deepFreeze(value)
  }
  return object
}
