import { useCallback, useSyncExternalStore } from 'react'
import { findActiveCue, trackTimeMs } from '../subtitles/findActiveCue'
import type { SubtitleCue } from '../subtitles/types'

export function useActiveCue(
  video: HTMLVideoElement | null,
  cues: readonly SubtitleCue[],
  offsetSeconds: number,
): SubtitleCue | null {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (!video || cues.length === 0) {
        return () => undefined
      }

      let frameId = 0

      const tick = () => {
        onStoreChange()
        if (!video.paused && !video.ended) {
          frameId = requestAnimationFrame(tick)
        }
      }

      const handlePlay = () => {
        cancelAnimationFrame(frameId)
        frameId = requestAnimationFrame(tick)
      }

      const handleStop = () => {
        cancelAnimationFrame(frameId)
        onStoreChange()
      }

      if (!video.paused && !video.ended) {
        frameId = requestAnimationFrame(tick)
      }

      video.addEventListener('timeupdate', onStoreChange)
      video.addEventListener('seeking', onStoreChange)
      video.addEventListener('seeked', onStoreChange)
      video.addEventListener('loadedmetadata', onStoreChange)
      video.addEventListener('play', handlePlay)
      video.addEventListener('pause', handleStop)
      video.addEventListener('ended', handleStop)

      return () => {
        cancelAnimationFrame(frameId)
        video.removeEventListener('timeupdate', onStoreChange)
        video.removeEventListener('seeking', onStoreChange)
        video.removeEventListener('seeked', onStoreChange)
        video.removeEventListener('loadedmetadata', onStoreChange)
        video.removeEventListener('play', handlePlay)
        video.removeEventListener('pause', handleStop)
        video.removeEventListener('ended', handleStop)
      }
    },
    [video, cues],
  )

  const getSnapshot = useCallback(() => {
    if (!video || cues.length === 0) {
      return null
    }
    return findActiveCue(cues, trackTimeMs(video.currentTime, offsetSeconds))
  }, [video, cues, offsetSeconds])

  return useSyncExternalStore(subscribe, getSnapshot, () => null)
}
