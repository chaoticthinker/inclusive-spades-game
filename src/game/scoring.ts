import type { HandScore, Score, Scores, TeamId } from './models'

export const WINNING_SCORE = 500

export function scoreContract(previous: Score, contract: number, tricks: number): HandScore {
  if (!Number.isInteger(contract) || contract < 2 || contract > 26 ||
      !Number.isInteger(tricks) || tricks < 0 || tricks > 13 ||
      !Number.isInteger(previous.points) || !Number.isInteger(previous.bags) ||
      previous.bags < 0 || previous.bags >= 10) {
    throw new RangeError('Invalid partnership contract, tricks, or previous score.')
  }
  const made = tricks >= contract
  const overtricks = made ? tricks - contract : 0
  const bags = previous.bags + overtricks
  const bagPenalty = Math.floor(bags / 10) * 100
  const contractPoints = (made ? 1 : -1) * 10 * contract
  const delta = contractPoints + overtricks - bagPenalty
  return {
    contract, tricks, made, overtricks, contractPoints, bagPenalty, delta,
    total: { points: previous.points + delta, bags: bags % 10 },
  }
}

export function gameWinner(scores: Scores): TeamId | null {
  const human = scores.human.points
  const opponents = scores.opponents.points
  if (human === opponents || Math.max(human, opponents) < WINNING_SCORE) return null
  return human > opponents ? 'human' : 'opponents'
}
