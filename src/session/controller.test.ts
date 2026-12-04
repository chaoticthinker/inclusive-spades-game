import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SessionController } from './controller'
import { seededRandom } from '../game/testHelpers'
import { describeEvent } from './presentation'

const subscriptions: (() => void)[] = []
function setup() {
  const controller = new SessionController({ random: seededRandom(42) })
  subscriptions.push(controller.subscribe(() => {}))
  controller.start()
  return controller
}
beforeEach(() => vi.useFakeTimers())
afterEach(() => { subscriptions.splice(0).forEach(unsubscribe => unsubscribe()); vi.useRealTimers() })

describe('shared session orchestration', () => {
  it('paces one computer action at a time and stops at the human turn', () => {
    const controller = setup()
    vi.advanceTimersByTime(999)
    expect(controller.getSnapshot().game!.bids).toEqual({})
    vi.advanceTimersByTime(1)
    expect(controller.getSnapshot().game!.bids.east).toBeDefined()
    expect(controller.getSnapshot().game!.turn).toBe('south')
    vi.advanceTimersByTime(10000)
    expect(Object.keys(controller.getSnapshot().game!.bids)).toHaveLength(1)
    expect(controller.bid(3)).toBe(true)
    vi.advanceTimersByTime(1000)
    expect(controller.getSnapshot().game!.bids.west).toBeDefined()
    expect(controller.getSnapshot().game!.bids.north).toBeUndefined()
    vi.advanceTimersByTime(1000)
    expect(controller.getSnapshot().game!.phase).toBe('playing')
  })
  it('survives subscribe/unsubscribe cycles without duplicate timers (StrictMode lifecycle)', () => {
    const controller = setup()
    subscriptions.pop()!()
    expect(vi.getTimerCount()).toBe(0)
    subscriptions.push(controller.subscribe(() => {}))
    const second = controller.subscribe(() => {})
    vi.advanceTimersByTime(1000)
    second()
    expect(controller.getSnapshot().game!.history.filter(event => event.type === 'bid-placed')).toHaveLength(1)
  })
  it('cancels stale computer callbacks on restart', () => {
    const controller = setup()
    vi.advanceTimersByTime(500)
    const old = controller.getSnapshot().game
    controller.start()
    vi.advanceTimersByTime(500)
    expect(controller.getSnapshot().game!.bids).toEqual({})
    vi.advanceTimersByTime(500)
    expect(controller.getSnapshot().game).not.toBe(old)
    expect(controller.getSnapshot().match).toBe(2)
    expect(controller.getSnapshot().game!.history.filter(event => event.type === 'bid-placed')).toHaveLength(1)
  })
  it('pauses for user review or dialogs, preserving game identity, and resumes once', () => {
    const controller = setup()
    const game = controller.getSnapshot().game
    controller.setBlocked(true)
    vi.advanceTimersByTime(10000)
    expect(controller.getSnapshot().game).toBe(game)
    controller.setBlocked(false)
    controller.setPaused(true)
    vi.advanceTimersByTime(10000)
    expect(controller.getSnapshot().game).toBe(game)
    controller.setPaused(false)
    vi.advanceTimersByTime(1000)
    expect(controller.getSnapshot().game!.turn).toBe('south')
  })
  it('supports manual pacing without advancing automatically or acting for the human', () => {
    const controller = setup()
    controller.setPace('manual')
    vi.advanceTimersByTime(100000)
    expect(controller.getSnapshot().game!.bids).toEqual({})
    expect(controller.stepComputer()).toBe(true)
    expect(controller.stepComputer()).toBe(false)
    expect(controller.getSnapshot().game!.turn).toBe('south')
    controller.setPaused(true)
    expect(controller.stepComputer()).toBe(false)
  })
  it('reschedules pace changes and rejects invalid or double human actions', () => {
    const controller = setup()
    const initial = controller.getSnapshot().game
    expect(controller.bid(3)).toBe(false)
    expect(controller.getSnapshot().game).toBe(initial)
    expect(controller.getSnapshot().error).toMatch(/turn/)
    controller.setPace('quick')
    vi.advanceTimersByTime(350)
    expect(controller.bid(0)).toBe(false)
    expect(controller.getSnapshot().error).toMatch(/Nil/)
    expect(controller.bid(4)).toBe(true)
    expect(controller.bid(4)).toBe(false)
    expect(controller.getSnapshot().game!.bids.south?.tricks).toBe(4)
    expect(controller.nextHand()).toBe(false)
  })
  it('announces the exact public events committed to shared history', () => {
    const controller = setup()
    controller.setPace('manual')
    controller.stepComputer()
    controller.bid(3)
    const { game, notices } = controller.getSnapshot()
    for (const event of game!.history) expect(notices.some(notice => notice.text.includes(describeEvent(event)))).toBe(true)
    const ids = notices.map(notice => notice.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
