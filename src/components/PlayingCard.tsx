
import { getCardName } from '../game/cards'
import type { Card as PlayingCardData, Suit } from '../game/models'
export type { Card as PlayingCardData, Suit } from '../game/models'

type PlayingCardProps = {
  card: PlayingCardData
  playable: boolean
  onSelect: (card: PlayingCardData) => void
}

const suitSymbols: Record<Suit, string> = {
  clubs: '♣',
  diamonds: '♦',
  hearts: '♥',
  spades: '♠',
}

export function PlayingCard({
  card,
  playable,
  onSelect,
}: PlayingCardProps) {
  return (
    <button
      type="button"
      className="playing-card"
      disabled={!playable}
      onClick={() => onSelect(card)}
      aria-label={`${getCardName(card)}, ${
        playable ? 'playable' : 'not playable'
      }`}
    >
      <span className="playing-card-face" aria-hidden="true">
        {card.rank} {suitSymbols[card.suit]}
      </span>

      <span className="playing-card-status" aria-hidden="true">
        {playable ? 'PLAYABLE' : 'NOT PLAYABLE'}
      </span>
    </button>
  )
}
