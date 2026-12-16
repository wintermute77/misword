import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ConnectionBanner } from './ConnectionBanner.tsx'

// Ticket 21: the connection banner.

afterEach(cleanup)

describe('connection banner', () => {
  // Scenarios 17 and 24.
  it('announces the lost connection and offers no buttons while reconnecting', () => {
    render(<ConnectionBanner failed={false} onRetry={() => {}} />)
    expect(screen.getByRole('alert').textContent).toBe('Connection lost. Reconnecting...')
    expect(screen.queryAllByRole('button')).toEqual([])
  })

  // Scenarios 19 and 20.
  it('offers Retry and Return home once the attempts have failed', () => {
    const onRetry = vi.fn()
    render(<ConnectionBanner failed onRetry={onRetry} />)
    expect(screen.getByRole('alert').textContent).toBe('Unable to reconnect.')
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalledOnce()
    history.replaceState(null, '', '/s/s1')
    fireEvent.click(screen.getByRole('button', { name: 'Return home' }))
    expect(location.pathname).toBe('/')
  })
})
