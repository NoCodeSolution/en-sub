// @vitest-environment jsdom

import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PlayerLoadingOverlay } from './PlayerLoadingOverlay'

const MIN_VISIBLE_MS = 650
const REVEAL_MS = 1350

describe('PlayerLoadingOverlay modes', () => {
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('renders compact non-blocking buffering status without veil or orb', () => {
    const { container } = render(<PlayerLoadingOverlay mode="buffering" />)

    const status = screen.getByRole('status')
    expect(status.classList.contains('player-buffering-overlay')).toBe(true)
    expect(container.querySelector('.player-buffering-overlay')).not.toBeNull()
    expect(container.querySelector('.player-loading')).toBeNull()
    expect(container.querySelector('.plasma-orb')).toBeNull()
  })

  it('renders plasma-orb veil for initial load and switches to buffering pill on rerender', () => {
    const { container, rerender } = render(<PlayerLoadingOverlay mode="initial" />)

    expect(container.querySelector('.player-loading')).not.toBeNull()
    expect(container.querySelector('.plasma-orb')).not.toBeNull()

    rerender(<PlayerLoadingOverlay mode="buffering" />)

    expect(container.querySelector('.player-loading')).toBeNull()
    expect(container.querySelector('.player-buffering-overlay')).not.toBeNull()
    expect(screen.getByRole('status').classList.contains('player-buffering-overlay')).toBe(true)
  })

  it('hides idle veil instantly when mode becomes hidden without waiting for timers', () => {
    const { container, rerender } = render(<PlayerLoadingOverlay mode="idle" />)
    expect(container.querySelector('.player-loading')).not.toBeNull()

    rerender(<PlayerLoadingOverlay mode="hidden" />)

    expect(container.firstChild).toBeNull()
  })

  it('unmounts buffering overlay immediately when mode becomes hidden', () => {
    const { container, rerender } = render(<PlayerLoadingOverlay mode="buffering" />)

    rerender(<PlayerLoadingOverlay mode="hidden" />)

    expect(container.firstChild).toBeNull()
  })

  it('reveals initial veil after MIN_VISIBLE_MS and unmounts it after REVEAL_MS (1350ms)', () => {
    vi.useFakeTimers()
    const { container, rerender } = render(<PlayerLoadingOverlay mode="initial" />)

    expect(container.querySelector('.player-loading')).not.toBeNull()

    rerender(<PlayerLoadingOverlay mode="hidden" />)
    expect(container.querySelector('.player-loading')).not.toBeNull()
    expect(container.querySelector('.player-loading.is-revealing')).toBeNull()

    act(() => {
      vi.advanceTimersByTime(MIN_VISIBLE_MS - 1)
    })
    expect(container.querySelector('.player-loading.is-revealing')).toBeNull()

    act(() => {
      vi.advanceTimersByTime(1)
    })
    const revealingVeil = container.querySelector('.player-loading.is-revealing')
    expect(revealingVeil).not.toBeNull()
    expect(revealingVeil?.getAttribute('data-state')).toBe('ready')

    act(() => {
      vi.advanceTimersByTime(REVEAL_MS - 1)
    })
    expect(container.querySelector('.player-loading')).not.toBeNull()

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(container.firstChild).toBeNull()
  })
})
