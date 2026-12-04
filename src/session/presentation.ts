import { getCardName, winningPlay } from '../game'
import type { Card, GameState, HistoryEvent, PlayerId, TeamId } from '../game'
import { playError } from '../game'

export type InformationMode = 'blind' | 'low-vision' | 'sighted'
export const modeNames: Record<InformationMode, string> = {
  blind: 'Blind / nonvisual', 'low-vision': 'Low vision', sighted: 'Sighted',
}
export const playerName: Record<PlayerId, string> = { north: 'Maya', east: 'Sam', south: 'You', west: 'Theo' }
export const teamName: Record<TeamId, string> = { human: 'Your team', opponents: 'Opponents' }

/** One vocabulary for visible history, live announcements, and review tools. */
export function describeEvent(event: HistoryEvent): string {
  switch (event.type) {
    case 'hand-started': return `Hand ${event.hand}. ${playerName[event.dealer]} ${event.dealer === 'south' ? 'deal' : 'deals'}. ${playerName[event.leader]} ${event.leader === 'south' ? 'bid' : 'bids'} first.`
    case 'bid-placed': return `${playerName[event.bid.player]} bid ${event.bid.tricks}.`
    case 'card-played': return `Trick ${event.trick}. ${playerName[event.play.player]} played the ${getCardName(event.play.card)}.`
    case 'spades-broken': return 'Spades are now broken.'
    case 'trick-completed': return `${playerName[event.trick.winner]} ${event.trick.winner === 'south' ? 'win' : 'wins'} trick ${event.trick.number} with the ${getCardName(winningPlay(event.trick.plays).card)}${event.trick.number < 13 ? ` and ${event.trick.winner === 'south' ? 'lead' : 'leads'} next.` : '.'}`
    case 'hand-scored': return `Hand ${event.hand} complete. ${(['human', 'opponents'] as const).map(team => {
      const score = event.summary.scores[team]
      return `${teamName[team]} ${score.made ? 'made' : 'missed'} the contract of ${score.contract}, taking ${score.tricks} tricks. Score change ${score.delta}; total ${score.total.points} points and ${score.total.bags} bags.`
    }).join(' ')}`
    case 'game-completed': return `${teamName[event.winner]} wins the game!`
  }
}

export function describeTurn(game: GameState): string {
  if (game.phase === 'game-over') return `${teamName[game.winner!]} wins the game.`
  if (game.phase === 'hand-complete') return 'Hand complete. Review the results, then start the next hand.'
  if (game.turn === 'south') return game.phase === 'bidding' ? 'Your turn to bid, from 1 to 13.' : 'Your turn to play a card.'
  return `${playerName[game.turn!]} is ${game.phase === 'bidding' ? 'choosing a bid' : 'choosing a card'}.`
}

export function cardAvailability(game: GameState, card: Card): { playable: boolean; reason: string } {
  if (game.phase === 'bidding') return { playable: false, reason: 'Inspect this card while bidding. Cards can be played after all bids.' }
  if (game.phase !== 'playing') return { playable: false, reason: 'This hand is complete.' }
  const reason = playError(game.hands.south, card, game.currentTrick?.plays[0]?.card.suit ?? null, game.spadesBroken)
  if (reason === 'must-follow-suit') return { playable: false, reason: `You must follow ${game.currentTrick!.plays[0].card.suit}.` }
  if (reason === 'spades-not-broken') return { playable: false, reason: 'Spades are not broken. Lead another suit while you have one.' }
  if (reason) return { playable: false, reason: 'This card is no longer in your hand.' }
  if (game.turn !== 'south') return { playable: false, reason: `Wait for your turn. ${describeTurn(game)}` }
  return { playable: true, reason: 'Playable. Select to review and confirm your play.' }
}

export function describeGame(game: GameState): string {
  return `Hand ${game.handNumber}. ${describeTurn(game)} ${game.currentTrick?.plays[0] ? `${game.currentTrick.plays[0].card.suit} led.` : 'No suit led.'} Spades ${game.spadesBroken ? 'broken' : 'not broken'}. Your team: ${game.scores.human.points} points, ${game.scores.human.bags} bags. Opponents: ${game.scores.opponents.points} points, ${game.scores.opponents.bags} bags.`
}
