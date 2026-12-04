import { describe, expect, it } from 'vitest'
import { gameWinner, scoreContract } from './scoring'

describe('partnership scoring', () => {
  it('scores exact contracts and overtricks', () => {
    expect(scoreContract({ points: 40, bags: 2 }, 6, 6)).toMatchObject({ made: true, delta: 60, total: { points: 100, bags: 2 } })
    expect(scoreContract({ points: 40, bags: 2 }, 6, 8)).toMatchObject({ overtricks: 2, delta: 62, total: { points: 102, bags: 4 } })
  })
  it('subtracts failed contracts without erasing accumulated bags', () => {
    expect(scoreContract({ points: 40, bags: 9 }, 7, 6)).toMatchObject({ made: false, overtricks: 0, delta: -70, total: { points: -30, bags: 9 } })
    expect(scoreContract({ points: 0, bags: 0 }, 26, 13).delta).toBe(-260)
  })
  it('applies the tenth-bag penalty and retains excess bags', () => {
    expect(scoreContract({ points: 400, bags: 9 }, 5, 6)).toMatchObject({ bagPenalty: 100, delta: -49, total: { points: 351, bags: 0 } })
    expect(scoreContract({ points: 400, bags: 8 }, 5, 9).total).toEqual({ points: 354, bags: 2 })
  })
  it('handles multiple bag penalties in one hand', () => {
    expect(scoreContract({ points: 0, bags: 9 }, 2, 13)).toMatchObject({ bagPenalty: 200, delta: -169, total: { points: -169, bags: 0 } })
  })
  it.each([[1, 5], [27, 5], [2.5, 5], [6, -1], [6, 14], [6, NaN]])('rejects invalid contract/trick values %s/%s', (contract, tricks) => {
    expect(() => scoreContract({ points: 0, bags: 0 }, contract, tricks)).toThrow()
  })
  it('rejects invalid score inputs', () => {
    expect(() => scoreContract({ points: Infinity, bags: 0 }, 2, 3)).toThrow()
    expect(() => scoreContract({ points: 0, bags: 10 }, 2, 3)).toThrow()
  })
})

describe('game completion', () => {
  it.each([
    [499, 400, null], [500, 499, 'human'], [510, 520, 'opponents'],
    [500, 500, null], [600, 600, null], [510, 509, 'human'], [-10, -20, null],
  ] as const)('evaluates final scores %s/%s as %s', (human, opponents, winner) => {
    expect(gameWinner({ human: { points: human, bags: 0 }, opponents: { points: opponents, bags: 0 } })).toBe(winner)
  })
})
