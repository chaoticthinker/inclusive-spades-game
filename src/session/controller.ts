import { applyAction, chooseComputerAction, createGame, getPlayerView } from '../game'
import type { Card, GameAction, GameState, RandomSource } from '../game'
import { describeEvent, describeTurn } from './presentation'

export type Pace = 'quick' | 'normal' | 'relaxed' | 'manual'
export const PACE_MS = { quick: 350, normal: 1000, relaxed: 2000 } as const
export interface Notice { readonly id: number; readonly text: string }
export interface SessionSnapshot {
  readonly game: GameState | null
  readonly match: number
  readonly paused: boolean
  readonly blocked: boolean
  readonly pace: Pace
  readonly error: string | null
  readonly notices: readonly Notice[]
}

/** Lifecycle/orchestration only. Engine rules remain in src/game.
 * One store lives above mode views; one timer is owned by its subscription lifecycle.
 */
export class SessionController {
  private snapshot: SessionSnapshot = { game: null, match: 0, paused: false, blocked: false, pace: 'normal', error: null, notices: [] }
  private listeners = new Set<() => void>()
  private timer: ReturnType<typeof setTimeout> | null = null
  private noticeId = 0
  private readonly random: RandomSource

  constructor(options: { random?: RandomSource } = {}) { this.random = options.random ?? Math.random }
  getSnapshot = (): SessionSnapshot => this.snapshot
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    this.schedule()
    return () => { this.listeners.delete(listener); if (this.listeners.size === 0) this.cancelTimer() }
  }
  private cancelTimer() {
    if (this.timer !== null) clearTimeout(this.timer)
    this.timer = null
  }
  private update(next: SessionSnapshot) {
    this.cancelTimer()
    this.snapshot = next
    this.listeners.forEach(listener => listener())
    this.schedule()
  }
  private canComputerAct() {
    const { game, paused, blocked } = this.snapshot
    return !!game && !paused && !blocked && game.turn !== null && game.turn !== 'south' &&
      (game.phase === 'playing' || game.phase === 'bidding')
  }
  private schedule() {
    if (this.timer !== null || this.listeners.size === 0 || !this.canComputerAct() || this.snapshot.pace === 'manual') return
    const expected = this.snapshot
    const delay = PACE_MS[this.snapshot.pace]
    this.timer = setTimeout(() => {
      this.timer = null
      // Snapshot identity also rejects callbacks from an old hand, match, or setting.
      if (this.snapshot !== expected || !this.canComputerAct()) return
      this.stepComputer()
    }, delay)
  }
  private accept(game: GameState, newMatch = false) {
    const old = newMatch ? 0 : this.snapshot.game?.history.length ?? 0
    const text = [...game.history.slice(old).map(describeEvent), describeTurn(game)].join(' ')
    this.update({
      ...this.snapshot, game, error: null,
      match: this.snapshot.match + (newMatch ? 1 : 0),
      paused: newMatch ? false : this.snapshot.paused,
      notices: [...(newMatch ? [] : this.snapshot.notices), { id: ++this.noticeId, text }],
    })
  }
  start = () => { this.accept(createGame({ random: this.random }), true) }
  private act(action: GameAction): boolean {
    if (!this.snapshot.game) return false
    try { this.accept(applyAction(this.snapshot.game, action, this.random)); return true }
    catch (error) { this.update({ ...this.snapshot, error: error instanceof Error ? error.message : 'That action could not be completed.' }); return false }
  }
  bid = (tricks: number) => this.act({ type: 'bid', player: 'south', tricks })
  play = (card: Card) => this.act({ type: 'play', player: 'south', card })
  nextHand = () => this.act({ type: 'next-hand' })
  setPaused = (paused: boolean) => { if (paused !== this.snapshot.paused) this.update({ ...this.snapshot, paused }) }
  setBlocked = (blocked: boolean) => { if (blocked !== this.snapshot.blocked) this.update({ ...this.snapshot, blocked }) }
  setPace = (pace: Pace) => { if (pace !== this.snapshot.pace) this.update({ ...this.snapshot, pace }) }
  stepComputer = (): boolean => {
    if (!this.canComputerAct()) return false
    const game = this.snapshot.game!
    const action = chooseComputerAction(getPlayerView(game, game.turn!))
    return action ? this.act(action) : false
  }
}
