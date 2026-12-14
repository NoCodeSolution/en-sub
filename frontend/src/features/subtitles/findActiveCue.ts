import type { SubtitleCue } from './types'

export function trackTimeMs(videoTimeSeconds: number, offsetSeconds: number): number {
  return videoTimeSeconds * 1000 + offsetSeconds * 1000
}

function findLastStartedIndex(cues: readonly SubtitleCue[], timeMs: number): number {
  let low = 0
  let high = cues.length - 1
  let result = -1

  while (low <= high) {
    const mid = (low + high) >>> 1
    const cue = cues[mid]
    if (!cue) {
      break
    }
    if (cue.startMs <= timeMs) {
      result = mid
      low = mid + 1
    } else {
      high = mid - 1
    }
  }

  return result
}

export function findActiveCue(
  cues: readonly SubtitleCue[],
  timeMs: number,
): SubtitleCue | null {
  const index = findLastStartedIndex(cues, timeMs)
  if (index === -1) {
    return null
  }

  const cue = cues[index]
  if (!cue || timeMs >= cue.endMs) {
    return null
  }

  return cue
}

export function findRepeatableCue(
  cues: readonly SubtitleCue[],
  timeMs: number,
): SubtitleCue | null {
  const index = findLastStartedIndex(cues, timeMs)
  return index === -1 ? null : (cues[index] ?? null)
}
