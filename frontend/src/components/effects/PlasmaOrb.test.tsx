// @vitest-environment jsdom

import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlasmaOrb } from './PlasmaOrb'

let rafCallbacks = new Map<number, FrameRequestCallback>()
let nextRafId = 1
let frameNow = 1000
let reducedMotion = false

function flushRafFrames(count: number, stepMs = 16): void {
  for (let i = 0; i < count; i += 1) {
    frameNow += stepMs
    const pending = Array.from(rafCallbacks.entries())
    rafCallbacks.clear()
    for (const [, callback] of pending) {
      callback(frameNow)
    }
  }
}

class TestPointerEvent extends MouseEvent {
  pointerType: string

  constructor(type: string, init: MouseEventInit & { pointerType?: string } = {}) {
    super(type, init)
    this.pointerType = init.pointerType ?? 'mouse'
  }
}

function makeRect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect
}

function dispatchFieldPointer(field: Element, type: string, clientX: number, clientY: number) {
  field.dispatchEvent(
    new TestPointerEvent(type, { clientX, clientY, bubbles: true, pointerType: 'mouse' }),
  )
}

describe('PlasmaOrb — user-driven magnetism vs autonomous motion under reduce-motion', () => {
  beforeEach(() => {
    rafCallbacks = new Map()
    nextRafId = 1
    frameNow = 1000
    reducedMotion = false
    vi.stubGlobal('PointerEvent', TestPointerEvent)
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      const id = nextRafId
      nextRafId += 1
      rafCallbacks.set(id, callback)
      return id
    })
    vi.stubGlobal('cancelAnimationFrame', (id: number) => {
      rafCallbacks.delete(id)
    })
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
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
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains('video-frame')) {
        return makeRect(0, 0, 800, 450)
      }
      if (this.classList.contains('plasma-orb')) {
        return makeRect(200, 125, 200, 200)
      }
      return makeRect(0, 0, 0, 0)
    })
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  function renderOrb() {
    const result = render(
      <div className="video-frame">
        <PlasmaOrb />
      </div>,
    )
    const field = result.container.querySelector('.video-frame') as HTMLElement
    const orb = result.container.querySelector('.plasma-orb') as HTMLElement
    const silhouette = result.container.querySelector('.liquid-silhouette') as SVGPathElement
    return { ...result, field, orb, silhouette }
  }

  it('keeps autonomous breathing running at idle in normal mode and reacts to pointer magnetism', () => {
    const { field, orb, silhouette } = renderOrb()

    flushRafFrames(60)
    expect(rafCallbacks.size).toBeGreaterThan(0)
    const idleD1 = silhouette.getAttribute('d')
    flushRafFrames(30, 33)
    const idleD2 = silhouette.getAttribute('d')
    expect(idleD2).not.toBe(idleD1)

    dispatchFieldPointer(field, 'pointermove', 620, 225)
    flushRafFrames(30)
    const press = Number.parseFloat(orb.style.getPropertyValue('--orb-press'))
    expect(press).toBeGreaterThan(0.1)
  })

  it('disables autonomous idle motion under reduce-motion but keeps magnetic pull at ~0.4 amplitude', () => {
    reducedMotion = false
    const normalRender = renderOrb()
    dispatchFieldPointer(normalRender.field, 'pointermove', 620, 225)
    flushRafFrames(160)
    const normalPress = Number.parseFloat(
      normalRender.orb.style.getPropertyValue('--orb-press'),
    )
    expect(normalPress).toBeGreaterThan(0.1)
    normalRender.unmount()
    rafCallbacks.clear()

    reducedMotion = true
    const reducedRender = renderOrb()
    flushRafFrames(20)
    expect(rafCallbacks.size).toBe(0)
    const restD1 = reducedRender.silhouette.getAttribute('d')

    dispatchFieldPointer(reducedRender.field, 'pointermove', 620, 225)
    expect(rafCallbacks.size).toBeGreaterThan(0)
    flushRafFrames(400)

    const reducePress = Number.parseFloat(
      reducedRender.orb.style.getPropertyValue('--orb-press'),
    )
    expect(reducePress).toBeGreaterThan(0.03)
    expect(reducePress / normalPress).toBeGreaterThan(0.34)
    expect(reducePress / normalPress).toBeLessThan(0.46)

    expect(rafCallbacks.size).toBe(0)
    flushRafFrames(5)
    expect(reducedRender.silhouette.getAttribute('d')).not.toBeNull()
    expect(rafCallbacks.size).toBe(0)
    expect(reducedRender.silhouette.getAttribute('d')).not.toBe(restD1)
  })

  it('settles and stops rAF after pointer leaves under reduce-motion, then wakes on re-entry', () => {
    reducedMotion = true
    const { field, orb } = renderOrb()

    flushRafFrames(10)
    expect(rafCallbacks.size).toBe(0)

    dispatchFieldPointer(field, 'pointermove', 620, 225)
    flushRafFrames(400)
    const pulledPress = Number.parseFloat(orb.style.getPropertyValue('--orb-press'))
    expect(pulledPress).toBeGreaterThan(0.03)

    dispatchFieldPointer(field, 'pointerleave', 620, 225)
    expect(rafCallbacks.size).toBeGreaterThan(0)
    flushRafFrames(500)

    expect(Number.parseFloat(orb.style.getPropertyValue('--orb-press'))).toBeLessThan(0.01)
    expect(rafCallbacks.size).toBe(0)

    dispatchFieldPointer(field, 'pointermove', 200, 225)
    expect(rafCallbacks.size).toBeGreaterThan(0)
  })
})
