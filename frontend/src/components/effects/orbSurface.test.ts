import { describe, expect, it } from 'vitest'
import { clamp, makeSurface, pathFromPoints, smoothstep } from './orbSurface'

describe('orbSurface helpers', () => {
  it('clamps values and computes smoothstep bounds', () => {
    expect(clamp(5, 0, 1)).toBe(1)
    expect(clamp(-2, 0, 1)).toBe(0)
    expect(smoothstep(0, 1, -1)).toBe(0)
    expect(smoothstep(0, 1, 2)).toBe(1)
    expect(smoothstep(0, 1, 0.5)).toBeCloseTo(0.5)
  })

  it('builds closed Catmull-Rom SVG paths from points', () => {
    const d = pathFromPoints([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ])
    expect(d.startsWith('M 0.00 0.00')).toBe(true)
    expect(d.endsWith('Z')).toBe(true)
    expect(pathFromPoints([])).toBe('')
  })

  it('produces a valid closed liquid surface that deforms with pressure', () => {
    const resting = makeSurface(113, 113, 1, 0, 0, 0, 1)
    const pulled = makeSurface(113, 113, 1, 0, 0.5, 0, 1)
    expect(resting.startsWith('M ')).toBe(true)
    expect(resting.endsWith(' Z')).toBe(true)
    expect(pulled).not.toBe(resting)
    expect(resting).not.toContain('NaN')
    expect(pulled).not.toContain('NaN')
  })
})
