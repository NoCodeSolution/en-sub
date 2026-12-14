import type { MediaPlayerInstance } from '@vidstack/react'
import { useCallback, useSyncExternalStore } from 'react'
import { findActiveCue, trackTimeMs } from '../subtitles/findActiveCue'
import type { SubtitleCue } from '../subtitles/types'

export function useActiveCue(
  player: MediaPlayerInstance | null,
  cues: readonly SubtitleCue[],
  offsetSeconds: number,
): SubtitleCue | null {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (!player || cues.length === 0) {
        return () => undefined
      }
      return player.subscribe((state) => {
        if (Number.isFinite(state.realCurrentTime)) {
          onStoreChange()
        }
      })
    },
    [player, cues],
  )

  const getSnapshot = useCallback(() => {
    if (!player || cues.length === 0) {
      return null
    }
    return findActiveCue(cues, trackTimeMs(player.$state.realCurrentTime(), offsetSeconds))
  }, [player, cues, offsetSeconds])

  return useSyncExternalStore(subscribe, getSnapshot, () => null)
}
