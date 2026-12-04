// @vitest-environment jsdom
import { StrictMode } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from './DemoApp'

describe('existing accessibility demos remain usable', () => {
  it.each(['Blind / nonvisual', 'Low vision', 'Sighted'])('preserves the %s selection, cancel, and result flow', async mode => {
    const user = userEvent.setup()
    render(<StrictMode><App /></StrictMode>)
    expect(screen.getByRole('heading', { level: 1, name: 'Play together, your way' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: new RegExp(`^${mode}`) }))
    await user.click(screen.getByRole('button', { name: /start hand/i }))
    const viewCards = mode === 'Blind / nonvisual' ? /continue to playable cards/i : /view playable cards/i
    await user.click(screen.getByRole('button', { name: viewCards }))
    await user.click(screen.getByRole('button', { name: /^(Play Queen of clubs|Queen of clubs, playable)$/ }))
    expect(screen.getByRole('heading', { level: 1, name: /confirm/i })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: /cancel/i }))
    expect(screen.getByRole('button', { name: /^(Play Queen of clubs|Queen of clubs, playable)$/ })).toBeEnabled()
    await user.click(screen.getByRole('button', { name: /^(Play Eight of clubs|8 of clubs, playable)$/ }))
    await user.click(screen.getByRole('button', { name: /^(confirm play|play card.*)$/i }))
    expect(screen.getByRole('heading', { level: 1, name: 'Trick complete' })).toHaveFocus()
    expect(screen.getByRole('heading', { level: 2, name: /maya wins/i })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /restart demo/i }))
    expect(screen.getByRole('heading', { level: 1, name: mode === 'Blind / nonvisual' ? 'Join the table' : 'Ready to play?' })).toHaveFocus()
  })
  it('preserves blind-mode hand review and repeated announcements', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: /^Blind \/ nonvisual/ }))
    await user.click(screen.getByRole('button', { name: /start hand/i }))
    await user.click(screen.getByRole('button', { name: 'Review hand' }))
    expect(screen.getByRole('heading', { name: 'Review your hand' })).toHaveFocus()
    expect(screen.getByText('Eight of clubs, playable')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Repeat announcement' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/Round 3, trick 1\. Clubs are led\./))
    await user.click(screen.getByRole('button', { name: 'Repeat announcement' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/Round 3, trick 1\. Clubs are led\./))
    await user.click(screen.getByRole('button', { name: /change information mode/i }))
    expect(screen.getByRole('heading', { level: 1, name: 'Play together, your way' })).toHaveFocus()
  })
  it('preserves keyboard-only completion of the low-vision demo', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.tab()
    await user.tab()
    expect(screen.getByRole('button', { name: /^Low vision/ })).toHaveFocus()
    await user.keyboard('{Enter}')
    for (const name of [/start hand/i, /view playable cards/i, /^8 of clubs, playable$/, /^play card$/i]) {
      await user.tab()
      expect(screen.getByRole('button', { name })).toHaveFocus()
      await user.keyboard('{Enter}')
    }
    expect(screen.getByRole('heading', { level: 1, name: 'Trick complete' })).toHaveFocus()
  })
})
