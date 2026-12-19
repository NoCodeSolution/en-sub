// @vitest-environment jsdom

import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AmbientBackground } from './AmbientBackground'

let rafCallbacks = new Map<number, FrameRequestCallback>()
let nextRafId = 1
let reducedMotion = false

function flushRafFrames(count: number): void {
  for (let i = 0; i < count; i += 1) {
    const pending = Array.from(rafCallbacks.entries())
    rafCallbacks.clear()
    for (const [, callback] of pending) {
      callback(1000 + i * 16)
    }
  }
}

function readParallaxX(root: HTMLElement): number {
  return Number.parseFloat(root.style.getPropertyValue('--parallax-x')) || 0
}

function dispatchPointerMove(clientX: number, clientY: number): void {
  window.dispatchEvent(
    new MouseEvent('pointermove', { clientX, clientY, bubbles: true }),
  )
}

describe('AmbientBackground — user-driven aurora parallax', () => {
  beforeEach(() => {
    rafCallbacks = new Map()
    nextRafId = 1
    reducedMotion = false
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      const id = nextRafId
      nextRafId += 1
      rafCallbacks.set(id, callback)
      return id
    })
    vi.stubGlobal('cancelAnimationFrame', (id: number) => {
      rafCallbacks.delete(id)
    })
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: (query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)' ? reducedMotion : false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }),
    })
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => false,
    })
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('renders layered aurora markup without legacy liquid-lines SVG paths', () => {
    const { container } = render(<AmbientBackground />)
    const root = container.querySelector<HTMLElement>('.ambient.aurora')

    expect(root).not.toBeNull()
    expect(root?.querySelectorAll('.aurora-layer')).toHaveLength(4)
    expect(root?.querySelectorAll('.aurora-ribbon')).toHaveLength(4)
    expect(root?.querySelector('.aurora-grain')).not.toBeNull()
    expect(root?.querySelector('.liquid-lines, .line-wide, .line-core, .line-fine, path')).toBeNull()
  })

  it('moves aurora parallax on pointermove in normal mode and stops scheduling once settled', () => {
    const { container } = render(<AmbientBackground />)
    const root = container.querySelector<HTMLElement>('.ambient.aurora') as HTMLElement

    expect(rafCallbacks.size).toBe(0)
    dispatchPointerMove(window.innerWidth * 0.95, window.innerHeight * 0.8)
    expect(rafCallbacks.size).toBe(1)

    flushRafFrames(200)
    const value = readParallaxX(root)
    expect(value).toBeGreaterThan(20)
    expect(rafCallbacks.size).toBe(0)
  })

  it('keeps parallax under reduce-motion at ~0.4 amplitude and slower lerp (0.03 vs 0.055)', () => {
    const targetX = window.innerWidth * 0.95
    const targetY = window.innerHeight * 0.8

    reducedMotion = false
    const normalRender = render(<AmbientBackground />)
    const normalRoot = normalRender.container.querySelector<HTMLElement>('.ambient.aurora') as HTMLElement
    dispatchPointerMove(targetX, targetY)
    flushRafFrames(1)
    const normalFirstFrameX = readParallaxX(normalRoot)
    flushRafFrames(300)
    const normalConvergedX = readParallaxX(normalRoot)
    normalRender.unmount()
    rafCallbacks.clear()

    reducedMotion = true
    const reducedRender = render(<AmbientBackground />)
    const reducedRoot = reducedRender.container.querySelector<HTMLElement>('.ambient.aurora') as HTMLElement
    dispatchPointerMove(targetX, targetY)
    flushRafFrames(1)
    const reducedFirstFrameX = readParallaxX(reducedRoot)
    flushRafFrames(400)
    const reducedConvergedX = readParallaxX(reducedRoot)

    expect(reducedConvergedX).toBeGreaterThan(5)
    expect(reducedFirstFrameX).toBeGreaterThan(0)
    expect(reducedFirstFrameX).toBeLessThan(normalFirstFrameX)
    expect(reducedConvergedX / normalConvergedX).toBeGreaterThan(0.34)
    expect(reducedConvergedX / normalConvergedX).toBeLessThan(0.46)
  })

  it('pauses parallax on document.hidden even under reduce-motion and resumes when visible', () => {
    reducedMotion = true
    let hidden = false
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => hidden,
    })

    const { container } = render(<AmbientBackground />)
    const root = container.querySelector<HTMLElement>('.ambient.aurora') as HTMLElement

    dispatchPointerMove(window.innerWidth * 0.95, window.innerHeight * 0.8)
    expect(rafCallbacks.size).toBe(1)

    hidden = true
    document.dispatchEvent(new Event('visibilitychange'))
    expect(rafCallbacks.size).toBe(0)

    dispatchPointerMove(window.innerWidth * 0.1, window.innerHeight * 0.5)
    expect(rafCallbacks.size).toBe(0)

    hidden = false
    document.dispatchEvent(new Event('visibilitychange'))
    expect(rafCallbacks.size).toBe(1)
    flushRafFrames(3)
    expect(readParallaxX(root)).not.toBe(0)
  })

  it('does not attach parallax work when enabled is false', () => {
    const { container } = render(<AmbientBackground enabled={false} />)
    const root = container.querySelector<HTMLElement>('.ambient.aurora') as HTMLElement
    expect(root.style.display).toBe('none')

    dispatchPointerMove(window.innerWidth * 0.95, window.innerHeight * 0.8)
    expect(rafCallbacks.size).toBe(0)
    expect(root.style.getPropertyValue('--parallax-x')).toBe('')
  })
})
