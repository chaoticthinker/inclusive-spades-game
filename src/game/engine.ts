import { dealDeck, sameCard, shuffleDeck, createDeck } from './cards'
import { SEATS, TEAMS, nextPlayer } from './models'
import type { GameAction, GameState, HistoryEvent, PlayerId, RandomSource, Scores } from './models'
import { GameRuleError, playError, resolveTrick } from './rules'
import { gameWinner, scoreContract } from './scoring'

function startHand(previous: GameState | null, dealer: PlayerId, random: RandomSource): GameState {
  const handNumber = previous ? previous.handNumber + 1 : 1
  const leader = nextPlayer(dealer)
  return {
    phase: 'bidding', handNumber, dealer, turn: leader,
    hands: dealDeck(shuffleDeck(createDeck(), random), dealer), bids: {}, spadesBroken: false,
    currentTrick: null, completedTricks: [], tricksWon: { north: 0, east: 0, south: 0, west: 0 },
    scores: previous?.scores ?? { human: { points: 0, bags: 0 }, opponents: { points: 0, bags: 0 } },
    completedHands: previous?.completedHands ?? [], winner: null,
    history: [...(previous?.history ?? []), { type: 'hand-started', hand: handNumber, dealer, leader }],
  }
}

/** New session. North deals first unless specified; dealer rotates each hand. */
export function createGame(options: { dealer?: PlayerId; random?: RandomSource } = {}): GameState {
  const dealer = options.dealer ?? 'north'
  if (!SEATS.includes(dealer)) throw new GameRuleError('invalid-action', 'Unknown dealer.')
  return startHand(null, dealer, options.random ?? Math.random)
}

/** Immutable transition: both humans and computers must use this boundary. */
export function applyAction(state: GameState, action: GameAction, random: RandomSource = Math.random): GameState {
  if (action.type === 'next-hand') {
    if (state.phase !== 'hand-complete') throw new GameRuleError('wrong-phase', 'The hand is not ready to advance.')
    return startHand(state, nextPlayer(state.dealer), random)
  }
  if (action.type !== 'bid' && action.type !== 'play') {
    throw new GameRuleError('invalid-action', 'Unknown game action.')
  }
  const phase = action.type === 'bid' ? 'bidding' : 'playing'
  if (state.phase !== phase) throw new GameRuleError('wrong-phase', `Cannot ${action.type} during ${state.phase}.`)
  if (action.player !== state.turn || !SEATS.includes(action.player)) {
    throw new GameRuleError('out-of-turn', 'This player does not have the turn.')
  }
  if (action.type === 'bid') {
    if (!Number.isInteger(action.tricks) || action.tricks < 1 || action.tricks > 13) {
      throw new GameRuleError('invalid-bid', 'Bid an integer from 1 to 13. Nil and blind nil are not supported.')
    }
    const bid = { player: action.player, tricks: action.tricks }
    const bids = { ...state.bids, [action.player]: bid }
    const done = SEATS.every(seat => bids[seat] !== undefined)
    const leader = nextPlayer(state.dealer)
    return {
      ...state, bids, phase: done ? 'playing' : 'bidding',
      turn: done ? leader : nextPlayer(action.player),
      currentTrick: done ? { number: 1, leader, plays: [] } : null,
      history: [...state.history, { type: 'bid-placed', hand: state.handNumber, bid }],
    }
  }

  const current = state.currentTrick
  if (!current) throw new GameRuleError('wrong-phase', 'There is no active trick.')
  const error = playError(state.hands[action.player], action.card, current.plays[0]?.card.suit ?? null, state.spadesBroken)
  if (error) throw new GameRuleError(error, {
    'card-not-held': 'That card is not in your hand.',
    'must-follow-suit': 'You must follow the leading suit when possible.',
    'spades-not-broken': 'Spades cannot be led before they are broken unless you hold only spades.',
    'wrong-phase': 'Not in the playing phase.', 'out-of-turn': 'It is not your turn.',
    'invalid-bid': 'Invalid bid.', 'invalid-action': 'Invalid action.',
  }[error])

  const play = { player: action.player, card: { ...action.card } }
  const plays = [...current.plays, play]
  const hands = { ...state.hands, [action.player]: state.hands[action.player].filter(card => !sameCard(card, action.card)) }
  const spadesBroken = state.spadesBroken || action.card.suit === 'spades'
  const history: HistoryEvent[] = [...state.history, { type: 'card-played', hand: state.handNumber, trick: current.number, play }]
  if (spadesBroken && !state.spadesBroken) history.push({ type: 'spades-broken', hand: state.handNumber, player: action.player })
  if (plays.length < 4) {
    return { ...state, hands, spadesBroken, history, turn: nextPlayer(action.player), currentTrick: { ...current, plays } }
  }

  const winner = resolveTrick(plays)
  const trick = { ...current, plays, winner }
  const completedTricks = [...state.completedTricks, trick]
  const tricksWon = { ...state.tricksWon, [winner]: state.tricksWon[winner] + 1 }
  history.push({ type: 'trick-completed', hand: state.handNumber, trick })
  if (completedTricks.length < 13) {
    return {
      ...state, hands, spadesBroken, history, completedTricks, tricksWon, turn: winner,
      currentTrick: { number: current.number + 1, leader: winner, plays: [] },
    }
  }

  const scoreTeam = (team: typeof TEAMS[number]) => {
    const [a, b] = team.players
    // A playing phase can only be entered after all four validated bids.
    return scoreContract(state.scores[team.id], state.bids[a]!.tricks + state.bids[b]!.tricks, tricksWon[a] + tricksWon[b])
  }
  const handScores = { human: scoreTeam(TEAMS[0]), opponents: scoreTeam(TEAMS[1]) }
  const scores: Scores = { human: handScores.human.total, opponents: handScores.opponents.total }
  const summary = { number: state.handNumber, dealer: state.dealer, bids: state.bids, tricks: completedTricks, scores: handScores }
  const gameWinningTeam = gameWinner(scores)
  history.push({ type: 'hand-scored', hand: state.handNumber, summary })
  if (gameWinningTeam) history.push({ type: 'game-completed', hand: state.handNumber, winner: gameWinningTeam })
  return {
    ...state, phase: gameWinningTeam ? 'game-over' : 'hand-complete', turn: null, currentTrick: null,
    hands, spadesBroken, completedTricks, tricksWon, scores, history,
    completedHands: [...state.completedHands, summary], winner: gameWinningTeam,
  }
}
