import type { MediaPlayerInstance } from '@vidstack/react'
import { useCallback, useSyncExternalStore } from 'react'

export function usePlayerLoading(
  player: MediaPlayerInstance | null,
  hasSource: boolean,
): boolean {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (!player || !hasSource) {
        return () => undefined
      }
      return player.subscribe((state) => {
        if (state.canPlay !== undefined || state.waiting !== undefined) {
          onStoreChange()
        }
      })
    },
    [player, hasSource],
  )

  const getSnapshot = useCallback(() => {
    if (!hasSource) {
      return false
    }
    if (!player) {
      return true
    }
    return !player.$state.canPlay() || player.$state.waiting()
  }, [player, hasSource])

  return useSyncExternalStore(subscribe, getSnapshot, () => hasSource)
}
