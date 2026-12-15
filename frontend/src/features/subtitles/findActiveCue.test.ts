import { describe, expect, it } from 'vitest'
import { findActiveCue, findRepeatableCue, trackTimeMs } from './findActiveCue'
import type { SubtitleCue } from './types'

const CUES: readonly SubtitleCue[] = [
  { startMs: 1000, endMs: 3000, text: 'First' },
  { startMs: 5000, endMs: 8000, text: 'Second' },
  { startMs: 10_000, endMs: 12_000, text: 'Third' },
]

describe('trackTimeMs', () => {
  it('adds offset in seconds to video time in milliseconds', () => {
    expect(trackTimeMs(2.5, 0)).toBe(2500)
    expect(trackTimeMs(2.5, 1.5)).toBe(4000)
    expect(trackTimeMs(2.5, -1)).toBe(1500)
  })
})

describe('findActiveCue', () => {
  it('returns null before the first cue, in gaps, and after the last cue', () => {
    expect(findActiveCue(CUES, 0)).toBeNull()
    expect(findActiveCue(CUES, 999)).toBeNull()
    expect(findActiveCue(CUES, 3000)).toBeNull()
    expect(findActiveCue(CUES, 4999)).toBeNull()
    expect(findActiveCue(CUES, 8000)).toBeNull()
    expect(findActiveCue(CUES, 12_000)).toBeNull()
    expect(findActiveCue([], 1500)).toBeNull()
  })

  it('treats startMs as inclusive and endMs as exclusive', () => {
    expect(findActiveCue(CUES, 1000)?.text).toBe('First')
    expect(findActiveCue(CUES, 2999)?.text).toBe('First')
    expect(findActiveCue(CUES, 5000)?.text).toBe('Second')
    expect(findActiveCue(CUES, 11_999)?.text).toBe('Third')
  })

  it('applies positive and negative track offsets independently', () => {
    expect(findActiveCue(CUES, trackTimeMs(3.5, 1.5))?.text).toBe('Second')
    expect(findActiveCue(CUES, trackTimeMs(4.6, 0.5))?.text).toBe('Second')
    expect(findActiveCue(CUES, trackTimeMs(4.6, 0))).toBeNull()
    expect(findActiveCue(CUES, trackTimeMs(1.6, -0.5))?.text).toBe('First')
    expect(findActiveCue(CUES, trackTimeMs(1.2, -0.3))).toBeNull()
  })
})

describe('findRepeatableCue', () => {
  it('returns the active cue when inside an interval', () => {
    expect(findRepeatableCue(CUES, 2500)?.text).toBe('First')
    expect(findRepeatableCue(CUES, 7000)?.text).toBe('Second')
  })

  it('falls back to the most recently started cue in a gap', () => {
    expect(findRepeatableCue(CUES, 3500)?.text).toBe('First')
    expect(findRepeatableCue(CUES, 9000)?.text).toBe('Second')
    expect(findRepeatableCue(CUES, 20_000)?.text).toBe('Third')
  })

  it('returns null before the first cue or for an empty track', () => {
    expect(findRepeatableCue(CUES, 500)).toBeNull()
    expect(findRepeatableCue([], 500)).toBeNull()
  })
})
