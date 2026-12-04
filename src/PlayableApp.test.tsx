// @vitest-environment jsdom
import { StrictMode } from 'react'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { seededRandom } from './game/testHelpers'

beforeEach(() => vi.useFakeTimers())
afterEach(() => { if (vi.isFakeTimers()) vi.clearAllTimers(); vi.useRealTimers() })

function button(text: string) {
  return Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(element => element.textContent === text)
}
function click(text: string) {
  const element = button(text)
  if (!element) throw new Error(`Missing button: ${text}`)
  element.focus()
  fireEvent.click(element)
}
function manualGame(mode = 'Sighted', seed = 42) {
  render(<StrictMode><App random={seededRandom(seed)} /></StrictMode>)
  fireEvent.click(screen.getByRole('radio', { name: new RegExp(`^${mode}`) }))
  click('Start Game')
  click('Accessibility')
  fireEvent.change(screen.getByLabelText('Computer pacing'), { target: { value: 'manual' } })
  click('Close Accessibility')
}
function reachHumanPlay() {
  click('Continue computer turn') // East bids
  fireEvent.change(screen.getByLabelText('Your bid'), { target: { value: '3' } })
  click('Place bid')
  for (let i = 0; i < 8 && !document.querySelector('[data-playable="true"]'); i++) click('Continue computer turn')
  expect(document.querySelector('[data-playable="true"]')).not.toBeNull()
}

describe('playable session and accessibility parity', () => {
  it('introduces partnerships, rules, a real start action, and thirteen inspectable cards', () => {
    manualGame()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Hand 1')
    expect(document.querySelectorAll('[data-card-id]')).toHaveLength(13)
    expect(document.querySelectorAll('[data-playable="false"]')).toHaveLength(13)
    const first = document.querySelector<HTMLButtonElement>('[data-card-id]')!
    first.focus(); fireEvent.click(first)
    expect(screen.getByRole('dialog', { name: 'Inspect card' })).toBeInTheDocument()
    expect(within(screen.getByRole('dialog')).getByText(/Inspect this card while bidding/)).toBeInTheDocument()
    click('Close Inspect card')
    expect(first).toHaveFocus()
    expect(document.querySelectorAll('[data-card-id]')).toHaveLength(13)
    click('Rules and help')
    expect(within(screen.getByRole('dialog')).getByText(/Nil and blind nil/)).toBeInTheDocument()
    click('Close Rules and help')
    expect(button('Rules and help')).toHaveFocus()
  })
  it('bids, inspects illegal cards, confirms legal cards, and restores focus on cancellation', () => {
    manualGame()
    reachHumanPlay()
    expect(screen.queryByLabelText('Your bid')).not.toBeInTheDocument()
    const illegal = document.querySelector<HTMLButtonElement>('[data-playable="false"]')!
    illegal.focus(); fireEvent.click(illegal)
    expect(screen.getByRole('dialog')).toHaveTextContent(/You must follow|Spades are not broken/)
    click('Close Inspect card')
    expect(illegal).toHaveFocus()
    const playable = document.querySelector<HTMLButtonElement>('[data-playable="true"]')!
    playable.focus(); fireEvent.click(playable)
    expect(screen.getByRole('heading', { name: 'Confirm your play' })).toHaveFocus()
    click('Cancel selection')
    expect(playable).toHaveFocus()
    expect(document.querySelectorAll('[data-card-id]')).toHaveLength(13)
    playable.focus(); fireEvent.click(playable)
    click('Play card')
    expect(document.querySelectorAll('[data-card-id]')).toHaveLength(12)
    expect(screen.getByRole('heading', { name: /Your hand · 12 cards/ })).toHaveFocus()
  })
  it('preserves bids, cards, turn, scores, history, and a draft bid when changing modes', () => {
    manualGame()
    fireEvent.change(screen.getByLabelText('Your bid'), { target: { value: '7' } })
    click('Accessibility')
    fireEvent.click(screen.getByRole('radio', { name: /^Low vision/ }))
    click('Close Accessibility')
    expect(screen.getByLabelText('Your bid')).toHaveValue('7')
    reachHumanPlay()
    const before = {
      hand: Array.from(document.querySelectorAll('[data-card-id]')).map(card => card.getAttribute('data-card-id')),
      score: screen.getByRole('region', { name: 'Scoreboard' }).textContent,
      turn: screen.getByRole('region', { name: 'Current turn' }).textContent,
      history: document.querySelector('[aria-label="Game event history"]')!.textContent,
    }
    for (const mode of ['Blind / nonvisual', 'Sighted', 'Low vision']) {
      click('Accessibility')
      fireEvent.click(screen.getByRole('radio', { name: new RegExp(`^${mode}`) }))
      act(() => vi.advanceTimersByTime(10000))
      click('Close Accessibility')
      expect(button('Accessibility')).toHaveFocus()
      expect(Array.from(document.querySelectorAll('[data-card-id]')).map(card => card.getAttribute('data-card-id'))).toEqual(before.hand)
      expect(screen.getByRole('region', { name: 'Scoreboard' }).textContent).toBe(before.score)
      expect(screen.getByRole('region', { name: 'Current turn' }).textContent).toBe(before.turn)
      expect(document.querySelector('[aria-label="Game event history"]')!.textContent).toBe(before.history)
    }
  })
  it('advances computers automatically once and pauses while Accessibility is open', () => {
    render(<StrictMode><App random={seededRandom(1)} /></StrictMode>)
    click('Start Game')
    act(() => vi.advanceTimersByTime(500))
    click('Accessibility')
    act(() => vi.advanceTimersByTime(10000))
    click('Close Accessibility')
    expect(button('Place bid')).toBeDisabled()
    act(() => vi.advanceTimersByTime(1000))
    expect(button('Place bid')).toBeEnabled()
    expect(document.querySelector('[aria-label="Game event history"]')!.textContent?.match(/Sam bid \d+\./g)).toHaveLength(1)
    click('Pause computers')
    click('Place bid')
    act(() => vi.advanceTimersByTime(10000))
    expect(document.querySelector('[aria-label="Game event history"]')).not.toHaveTextContent(/Theo bid/)
    click('Resume computers')
    act(() => vi.advanceTimersByTime(1000))
    expect(document.querySelector('[aria-label="Game event history"]')).toHaveTextContent(/Theo bid/)
  })
  it('supports keyboard mode selection, dialog focus trapping, Escape, and hand review', async () => {
    vi.useRealTimers()
    const user = userEvent.setup()
    manualGame('Blind / nonvisual')
    button('Accessibility')!.focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('heading', { name: 'Accessibility' })).toHaveFocus()
    expect(fireEvent.keyDown(document.activeElement!, { key: 'Tab', shiftKey: true })).toBe(false)
    expect(button('Close Accessibility')).toHaveFocus()
    expect(fireEvent.keyDown(document.activeElement!, { key: 'Tab' })).toBe(false)
    expect(screen.getByRole('radio', { name: /^Blind/ })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(button('Accessibility')).toHaveFocus()
    click('Review hand')
    expect(screen.getByRole('heading', { name: /Your hand · 13 cards/ })).toHaveFocus()
    await user.tab()
    expect(document.activeElement).toHaveAttribute('data-card-id')
    await user.keyboard('{Enter}')
    expect(screen.getByRole('dialog', { name: 'Inspect card' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(document.activeElement).toHaveAttribute('data-card-id')
  })
  it('queues shared history announcements, repeats them, and discards old-match speech on restart', () => {
    manualGame()
    act(() => vi.advanceTimersByTime(100))
    const first = screen.getByRole('status').textContent!
    expect(first).toContain('Hand 1. Maya deals.')
    expect(document.querySelector('[aria-label="Game event history"]')).toHaveTextContent('Hand 1. Maya deals.')
    click('Repeat last message')
    act(() => vi.advanceTimersByTime(100))
    expect(screen.getByRole('status').textContent).toBe(first)
    click('Continue computer turn')
    act(() => vi.advanceTimersByTime(1700))
    expect(screen.getByRole('status')).toHaveTextContent(/Sam bid/)
    click('New game')
    click('Confirm new game')
    act(() => vi.advanceTimersByTime(100))
    expect(screen.getByRole('status')).toHaveTextContent(/Hand 1\. Maya deals/)
    expect(screen.getByRole('status')).not.toHaveTextContent(/Sam bid \d+\./)
    expect(document.querySelector('[aria-label="Game event history"]')).not.toHaveTextContent(/Sam bid \d+\./)
  })
  it('supports keyboard bidding, legal selection, cancellation, and playing a card', async () => {
    vi.useRealTimers()
    const user = userEvent.setup()
    manualGame('Blind / nonvisual')
    click('Continue computer turn')
    expect(screen.getByLabelText('Your bid')).toHaveFocus()
    await user.tab()
    expect(button('Place bid')).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('heading', { name: /Your hand · 13 cards/ })).toHaveFocus()
    for (let i = 0; i < 8 && !document.querySelector('[data-playable="true"]'); i++) click('Continue computer turn')
    for (let i = 0; i < 14 && document.activeElement?.getAttribute('data-playable') !== 'true'; i++) await user.tab()
    expect(document.activeElement).toHaveAttribute('data-playable', 'true')
    const card = document.activeElement
    await user.keyboard('{Enter}')
    expect(screen.getByRole('heading', { name: 'Confirm your play' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(card).toHaveFocus()
    await user.keyboard('{Enter}')
    await user.tab()
    expect(button('Play card')).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('heading', { name: /Your hand · 12 cards/ })).toHaveFocus()
  })
})

describe('complete matches through the rendered UI', () => {
  it.each(['Sighted', 'Low vision', 'Blind / nonvisual'])('finishes a full multi-hand game in %s mode', mode => {
    manualGame(mode, 7)
    let humanPlays = 0, subsequentHands = 0, steps = 0
    while (!document.querySelector('[data-stage-heading]')!.textContent!.includes('wins the game') && steps++ < 12000) {
      const bid = document.querySelector<HTMLSelectElement>('#human-bid')
      const playable = document.querySelector<HTMLButtonElement>('[data-playable="true"]')
      if (button('Start next hand')) { click('Start next hand'); subsequentHands++ }
      else if (bid && !button('Place bid')!.disabled) {
        fireEvent.change(bid, { target: { value: '3' } }); click('Place bid')
      } else if (playable) {
        fireEvent.click(playable); click('Play card'); humanPlays++
      } else {
        expect(button('Continue computer turn')).toBeEnabled()
        click('Continue computer turn')
      }
    }
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/wins the game/)
    expect(humanPlays).toBeGreaterThanOrEqual(26)
    expect(subsequentHands).toBeGreaterThan(0)
    expect(screen.getByRole('region', { name: /Hand \d+ results/ })).toHaveTextContent('All 13 tricks are complete.')
    const history = document.querySelector('[aria-label="Game event history"]')!
    expect(history).toHaveTextContent(/wins the game/)
    fireEvent.change(screen.getByLabelText('Review hand'), { target: { value: '1' } })
    expect(history).toHaveTextContent('Hand 1 complete.')
    click('Start new game')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Hand 1 · Bidding')
    expect(document.querySelectorAll('[data-card-id]')).toHaveLength(13)
    expect(document.querySelector('[aria-label="Game event history"]')).not.toHaveTextContent(/wins the game/)
  }, 60000)
})
