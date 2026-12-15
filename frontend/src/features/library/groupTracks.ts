import type { SubtitleLanguage } from '../subtitles/types'
import type { LibrarySubtitleTrackMeta } from './types'

export function groupTracksByLanguage(
  tracks: readonly LibrarySubtitleTrackMeta[],
): Map<string, LibrarySubtitleTrackMeta[]> {
  const grouped = new Map<string, LibrarySubtitleTrackMeta[]>()
  for (const track of tracks) {
    const bucket = grouped.get(track.languageCode) ?? []
    bucket.push(track)
    grouped.set(track.languageCode, bucket)
  }
  return grouped
}

export function pickDefaultTrackByLanguage(
  tracks: readonly LibrarySubtitleTrackMeta[],
  language: SubtitleLanguage,
): LibrarySubtitleTrackMeta | null {
  const candidates = groupTracksByLanguage(tracks).get(language) ?? []
  if (candidates.length === 0) {
    return null
  }
  return candidates.find((track) => track.isDefault) ?? candidates[0] ?? null
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return ''
  }
  if (bytes < 1024) {
    return `${bytes} Б`
  }
  const units = ['КБ', 'МБ', 'ГБ', 'ТБ']
  let value = bytes / 1024
  let unitIndex = 0
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024
    unitIndex += 1
  }
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[unitIndex]}`
}
