// @vitest-environment jsdom

/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { PlayerLoadingOverlay } from './PlayerLoadingOverlay'

const violetCss = readFileSync(resolve(process.cwd(), 'src/styles/violet.css'), 'utf8')

describe('PlayerLoadingOverlay modes', () => {
  afterEach(() => {
    cleanup()
  })

  it('renders compact non-blocking buffering overlay without dark veil for playing video', () => {
    const { container } = render(<PlayerLoadingOverlay mode="buffering" />)

    expect(container.querySelector('.player-buffering-overlay')).not.toBeNull()
    expect(container.querySelector('.player-loading')).toBeNull()
    expect(container.querySelector('.plasma-orb')).toBeNull()

    expect(violetCss).toContain('.player-buffering-overlay')
    expect(violetCss).toMatch(/\.player-buffering-overlay\s*\{[^}]*pointer-events:\s*none/)
    expect(violetCss).not.toContain('z-index: 60')
    expect(violetCss).not.toContain('z-index:60')
  })

  it('renders plasma-orb for initial load and switches instantly to buffering pill on rerender', () => {
    const { container, rerender } = render(<PlayerLoadingOverlay mode="initial" />)
    expect(container.querySelector('.player-loading')).not.toBeNull()
    expect(container.querySelector('.plasma-orb')).not.toBeNull()

    rerender(<PlayerLoadingOverlay mode="buffering" />)
    expect(container.querySelector('.player-loading')).toBeNull()
    expect(container.querySelector('.player-buffering-overlay')).not.toBeNull()
  })

  it('unmounts full loader and orb completely when mode becomes hidden from buffering', () => {
    const { container, rerender } = render(<PlayerLoadingOverlay mode="buffering" />)
    rerender(<PlayerLoadingOverlay mode="hidden" />)
    expect(container.firstChild).toBeNull()
  })
})
